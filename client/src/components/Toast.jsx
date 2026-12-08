import React from 'react';
import { useToast } from '../context/ToastContext';

export default function Toast() {
  const { message, visible } = useToast();
  return (
    <div className={`toast${visible ? '' : ' hide'}`} role="status" aria-live="polite">
      {message}
    </div>
  );
}

