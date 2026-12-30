import { GoogleAuthProvider } from 'firebase/auth';

export function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function canUsePopup(): boolean {
  return typeof window !== 'undefined' && typeof window.open === 'function';
}

export function shouldFallbackToRedirect(err: { code?: string; message?: string }): boolean {
  const code = err?.code;
  const message = String(err?.message || '');
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment' ||
    message.includes('window.open')
  );
}

export function formatGoogleAuthError(err: { code?: string; message?: string }, hostname?: string): string {
  const code = err?.code;
  switch (code) {
    case 'auth/unauthorized-domain':
      return `Este dominio${hostname ? ` (${hostname})` : ''} no está autorizado en Firebase Authentication. Agrégalo en Firebase Console > Authentication > Settings > Authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'El inicio de sesión con Google no está habilitado en Firebase Authentication.';
    case 'auth/popup-blocked':
      return 'El navegador bloqueó la ventana emergente de Google. Redirigiendo...';
    case 'auth/network-request-failed':
      return 'Error de red al conectar con Google. Verifica tu conexión e intenta de nuevo.';
    case 'auth/internal-error':
      return 'Error interno de Firebase Auth al iniciar con Google. Verifica la configuración OAuth en Firebase Console.';
    default: {
      const detail = code || err?.message;
      return detail
        ? `Error al iniciar sesión con Google (${detail}). Intenta de nuevo.`
        : 'Error al iniciar sesión con Google. Intenta de nuevo.';
    }
  }
}
