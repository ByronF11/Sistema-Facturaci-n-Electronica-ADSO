/**
 * @file layout.js
 * @description Layout para flujos de Autenticación. Retira el Sidebar operativo 
 * ofreciendo un lienzo limpio para controles de identidad.
 */

export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-10">
      {children}
    </div>
  );
}
