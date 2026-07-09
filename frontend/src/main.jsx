import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              borderRadius: '6px',
              border: '1px solid #E3E6EF',
              boxShadow: '0 1px 3px rgba(20,29,66,0.08)',
              fontSize: '13px',
              color: '#1A1F36',
            },
            success: { iconTheme: { primary: '#1F8A4C', secondary: '#fff' } },
            error: { iconTheme: { primary: '#D9232A', secondary: '#fff' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
