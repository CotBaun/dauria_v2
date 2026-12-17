import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './admin-ui/admin.css';
import { AdminApp } from './admin-ui/AdminApp';

createRoot(document.getElementById('admin-root')!).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>
);
