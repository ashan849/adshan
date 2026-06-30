import { createGuestUser, saveUser, signInWithGoogle } from './auth';

const getFirebaseAuthMessage = (error) => {
  if (error?.code === 'auth/configuration-not-found') {
    return 'Firebase Authentication is not enabled for this project. In Firebase Console, open Authentication, click Get started, then enable Google sign-in.';
  }

  if (error?.code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in Firebase Authentication. Add localhost, 127.0.0.1, and your deployed domain in Authentication > Settings > Authorized domains.';
  }

  return error?.message || 'Google sign-in failed. Please try again.';
};

export default function Login({ onLogin }) {
  const handleGoogleLogin = async () => {
    try {
      const googleUser = await signInWithGoogle();
      saveUser(googleUser);
      onLogin?.(googleUser);
    } catch (error) {
      console.error('Firebase Google sign-in failed:', error);
      window.alert(getFirebaseAuthMessage(error));
    }
  };

  const handleGuestLogin = () => {
    const guestUser = createGuestUser();
    saveUser(guestUser);
    onLogin?.(guestUser);
  };

  return (
    <div className="auth-actions">
      <button className="auth-button auth-google-button" onClick={handleGoogleLogin}>
        <span className="auth-button-icon auth-google-icon">
          <svg width="24" height="24" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
          </svg>
        </span>
        <span>Continue with Google</span>
      </button>

      <div className="auth-divider">
        <span></span>
        <p>OR</p>
        <span></span>
      </div>

      <button className="auth-button auth-guest-button" onClick={handleGuestLogin}>
        <span className="auth-button-icon auth-guest-icon">
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 12.6a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" fill="currentColor"/>
            <path d="M4.8 19.6c.7-3.2 3.5-5.2 7.2-5.2s6.5 2 7.2 5.2c.1.5-.3 1-.8 1H5.6c-.5 0-.9-.5-.8-1Z" fill="currentColor"/>
          </svg>
        </span>
        <span>Continue as Guest</span>
      </button>

      <style>{`
        .auth-actions {
          box-sizing: border-box;
          display: grid;
          gap: clamp(14px, 2.2vh, 22px);
          width: 100%;
          margin-top: 0;
        }
        .auth-button {
          box-sizing: border-box;
          position: relative;
          width: 100%;
          height: clamp(54px, 6.6vh, 68px);
          border-radius: 14px;
          border: 0;
          display: grid;
          grid-template-columns: 72px 1fr 48px;
          align-items: center;
          padding: 0 18px;
          font-size: clamp(15px, 1.7vh, 17px);
          font-weight: 800;
          font-family: inherit;
          cursor: pointer;
          overflow: hidden;
          transition: transform 180ms ease, box-shadow 180ms ease, filter 180ms ease;
        }
        .auth-button:hover {
          transform: translateY(-1px);
          filter: brightness(1.03);
        }
        .auth-button:active {
          transform: translateY(0);
        }
        .auth-button-icon {
          width: clamp(34px, 4.8vh, 44px);
          height: clamp(34px, 4.8vh, 44px);
          border-radius: 999px;
          display: inline-grid;
          place-items: center;
          justify-self: start;
        }
        .auth-google-button {
          color: #10233d;
          background: #ffffff;
          box-shadow:
            inset 0 1px 0 rgba(255,255,255,0.92),
            0 14px 28px rgba(22,68,104,0.18);
        }
        .auth-google-icon {
          background: transparent;
          box-shadow: none;
        }
        .auth-guest-button {
          color: #f8fafc;
          background: linear-gradient(100deg, #35bd62 0%, #0692cd 100%);
          border: 1px solid rgba(27, 151, 190, 0.25);
          box-shadow:
            inset 0 1px 1px rgba(255,255,255,0.22),
            0 16px 30px rgba(7,126,169,0.24);
          text-shadow: 0 1px 2px rgba(0,0,0,0.24);
        }
        .auth-guest-icon {
          color: #ffffff;
          background: transparent;
          border: 0;
          box-shadow: none;
        }
        .auth-divider {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          gap: 24px;
          align-items: center;
          color: #5f6b79;
          font-size: 14px;
          letter-spacing: 0.05em;
        }
        .auth-divider span {
          height: 1px;
          background: #d4dde5;
        }
        .auth-divider p {
          margin: 0;
        }
        @media (max-width: 520px) {
          .auth-actions {
            gap: 12px;
          }
          .auth-button {
            height: 44px;
            grid-template-columns: 42px 1fr 8px;
            border-radius: 10px;
            padding: 0 12px;
            font-size: 12px;
          }
          .auth-button-icon {
            width: 26px;
            height: 26px;
          }
          .auth-button-icon svg {
            width: 18px;
            height: 18px;
          }
          .auth-divider {
            gap: 12px;
            font-size: 11px;
          }
        }
      `}</style>
    </div>
  );
}
