const mongoose = require('mongoose');
const { createLocalModel } = require('../config/localDbAdapter');

function createHybridModel(name, schema, collectionName, defaultsFn, populateRefs = {}) {
  const MongooseModel = mongoose.models[name] || mongoose.model(name, schema);
  const LocalModel = createLocalModel(collectionName, defaultsFn, populateRefs);

  const getActive = () => (mongoose.connection.readyState === 1 ? MongooseModel : LocalModel);

  return new Proxy(function () {}, {
    construct(target, args) {
      const Active = getActive();
      return new Active(...args);
    },
    get(target, prop) {
      const Active = getActive();
      const val = Active[prop];
      return typeof val === 'function' ? val.bind(Active) : val;
    }
  });
}

module.exports = { createHybridModel };
