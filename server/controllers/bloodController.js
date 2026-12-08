const User = require('../models/User');
const BloodRequest = require('../models/BloodRequest');
const { findMatchingDonors } = require('../services/bloodService');
const { sendDonorSmsOptional } = require('../services/twilioService');
const { haversine } = require('../services/geoService');

function formatRequestResponse(reqDoc) {
  if (!reqDoc) return null;
  return {
    id: String(reqDoc._id),
    requesterId: String(reqDoc.requester?._id || reqDoc.requester),
    requesterName: reqDoc.requesterName,
    bloodGroup: reqDoc.bloodGroup,
    hospital: reqDoc.hospital,
    location: reqDoc.location,
    status: reqDoc.status,
    createdAt: reqDoc.createdAt,
    responses: (reqDoc.responses || []).map(r => ({
      donorId: String(r.donor?._id || r.donor),
      name: r.name,
      bloodGroup: r.bloodGroup,
      dist: r.dist,
      status: r.status,
      updatedAt: r.updatedAt
    }))
  };
}

async function getDonors(req, res) {
  try {
    const lat = Number(req.query.lat || req.user.location?.lat || 13.0827);
    const lng = Number(req.query.lng || req.user.location?.lng || 80.2707);
    const bloodGroup = req.query.bloodGroup || req.user.bloodGroup || 'B+';

    const users = await User.find({ donorOptIn: true });
    const match = findMatchingDonors({
      users,
      requesterId: req.user._id,
      bloodGroup,
      lat,
      lng,
      maxKm: 10
    });

    const activeMyRequest = await BloodRequest.findOne({ requester: req.user._id, status: 'active' });
    const allActive = await BloodRequest.find({ status: 'active' }).sort({ createdAt: -1 }).limit(10);
    const communityRequests = allActive
      .filter(r => String(r.requester?._id || r.requester) !== String(req.user._id))
      .map(formatRequestResponse);

    return res.json({
      bloodGroup,
      expandedCompatibility: match.expandedCompatibility,
      donors: match.donors,
      activeRequest: formatRequestResponse(activeMyRequest),
      communityRequests
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load donors.' });
  }
}

async function createRequest(req, res) {
  try {
    const lat = Number(req.body.lat || req.user.location?.lat || 13.0827);
    const lng = Number(req.body.lng || req.user.location?.lng || 80.2707);
    const bloodGroup = req.body.bloodGroup || req.user.bloodGroup || 'B+';
    const hospital = req.body.hospital || 'Apollo Hospitals, Greams Road';

    await BloodRequest.updateMany(
      { requester: req.user._id, status: 'active' },
      { status: 'cancelled' }
    );

    const users = await User.find({ donorOptIn: true });
    const match = findMatchingDonors({
      users,
      requesterId: req.user._id,
      bloodGroup,
      lat,
      lng,
      maxKm: 10
    });

    const created = await BloodRequest.create({
      requester: req.user._id,
      requesterName: req.user.name,
      bloodGroup,
      hospital,
      location: { lat, lng },
      status: 'active',
      responses: match.donors.map(d => ({
        donor: d.donor,
        name: d.name,
        bloodGroup: d.bloodGroup,
        dist: d.dist,
        status: 'pending',
        updatedAt: new Date()
      }))
    });

    // Optional Twilio notify
    for (const d of match.donors.slice(0, 5)) {
      if (d.phone) {
        sendDonorSmsOptional({
          donorPhone: d.phone,
          requesterName: req.user.name,
          bloodGroup,
          hospitalName: hospital
        }).catch(() => {});
      }
    }

    const formatted = formatRequestResponse(created);
    const io = req.app.get('io');
    if (io) {
      io.emit('blood:new', {
        request: formatted,
        expandedCompatibility: match.expandedCompatibility
      });
    }

    return res.status(201).json({
      request: formatted,
      expandedCompatibility: match.expandedCompatibility,
      notifiedCount: match.donors.length
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to broadcast blood request.' });
  }
}

async function cancelRequest(req, res) {
  try {
    const requestId = req.body.requestId;
    let cancelledIds = [];

    if (requestId) {
      const doc = await BloodRequest.findById(requestId);
      if (doc && String(doc.requester) === String(req.user._id)) {
        doc.status = 'cancelled';
        await doc.save();
        cancelledIds.push(String(doc._id));
      }
    } else {
      const actives = await BloodRequest.find({ requester: req.user._id, status: 'active' });
      cancelledIds = actives.map(a => String(a._id));
      await BloodRequest.updateMany(
        { requester: req.user._id, status: 'active' },
        { status: 'cancelled' }
      );
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('blood:cancelled', {
        requesterId: String(req.user._id),
        requestIds: cancelledIds
      });
    }

    return res.json({ ok: true, cancelledIds });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to cancel blood request.' });
  }
}

async function respondToRequest(req, res) {
  try {
    const { requestId, donorId, action } = req.body || {};
    let reqDoc = requestId
      ? await BloodRequest.findById(requestId)
      : await BloodRequest.findOne({ status: 'active' });

    if (!reqDoc) {
      return res.status(404).json({ error: 'Active blood request not found.' });
    }

    const targetDonorId = String(donorId || req.user._id);
    const targetUser = donorId ? await User.findById(donorId) : req.user;
    if (!targetUser) {
      return res.status(404).json({ error: 'Donor not found.' });
    }

    const responses = Array.isArray(reqDoc.responses) ? [...reqDoc.responses] : [];
    const existingIdx = responses.findIndex(r => String(r.donor?._id || r.donor) === targetDonorId);

    let nextStatus = 'coming';
    if (action === 'decline' || action === 'remove') {
      nextStatus = 'stopped';
    } else if (existingIdx >= 0 && responses[existingIdx].status === 'coming' && !action) {
      nextStatus = 'stopped';
    }

    const dist = Number(
      haversine(
        reqDoc.location?.lat || 13.0827,
        reqDoc.location?.lng || 80.2707,
        targetUser.location?.lat || 13.0827,
        targetUser.location?.lng || 80.2707
      ).toFixed(1)
    ) || 1.2;

    if (existingIdx >= 0) {
      responses[existingIdx] = {
        ...responses[existingIdx],
        status: nextStatus,
        updatedAt: new Date()
      };
    } else {
      responses.push({
        donor: targetUser._id,
        name: targetUser.name,
        bloodGroup: targetUser.bloodGroup,
        dist,
        status: nextStatus,
        updatedAt: new Date()
      });
    }

    // Once one donor confirms, remaining Waiting donors become Stopped
    if (nextStatus === 'coming') {
      for (let i = 0; i < responses.length; i++) {
        if (String(responses[i].donor?._id || responses[i].donor) !== targetDonorId && responses[i].status === 'pending') {
          responses[i] = { ...responses[i], status: 'stopped', updatedAt: new Date() };
        }
      }
    }

    reqDoc.responses = responses;
    await reqDoc.save();

    const formatted = formatRequestResponse(reqDoc);
    const io = req.app.get('io');
    if (io) {
      io.emit('blood:response', {
        request: formatted,
        donorName: targetUser.name,
        donorId: targetDonorId,
        status: nextStatus
      });
    }

    return res.json({
      request: formatted,
      status: nextStatus,
      donorName: targetUser.name
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to record donor response.' });
  }
}

module.exports = { getDonors, createRequest, cancelRequest, respondToRequest };
