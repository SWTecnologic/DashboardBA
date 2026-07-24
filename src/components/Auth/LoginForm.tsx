import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'; 

interface LoginFormProps {
  onLogin: (email: string, password: string) => Promise<void>;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !password) {
      setError('Credenciais obrigatórias.');
      return;
    }
    
    setError('');
    setIsLoading(true);

    try {
      await onLogin(email, password);
    } catch (err: any) {
      console.error(err);
      setError('Acesso negado. Verifique os dados.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 p-4">
      <div className="max-w-sm w-full">
        
        {/* Card Admin Compacto */}
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          
          {/* Barra de Status Topo */}
          <div className="h-1.5 w-full bg-gradient-to-r from-orange-600 to-red-600"></div>

          <div className="p-8">
            <div className="text-center mb-8">
              {/* Logo Redonda com Arco Decorativo */}
              <div className="mx-auto h-24 w-24 relative flex items-center justify-center mb-4">
                {/* Arco Decorativo ao Redor */}
                <div className="absolute inset-0 rounded-full border-2 border-dashed border-orange-500 animate-spin-slow"></div>
                <div className="absolute -inset-1 rounded-full border-2 border-orange-500/30"></div>
                
                {/* Container da Imagem Redonda */}
                <div className="h-20 w-20 bg-slate-50 rounded-full overflow-hidden flex items-center justify-center border-2 border-orange-500 shadow-md p-1 relative z-10">
                  <img 
                    src="icon.png" 
                    alt="Admin Logo" 
                    className="w-full h-full object-cover rounded-full"
                  />
                </div>
              </div>
              
              <h2 className="text-xl font-bold text-slate-800 uppercase tracking-wide flex items-center justify-center gap-2">
                Dashboard BoraAli
              </h2>
            </div>

            {error && (
              <div className="mb-5 p-3 bg-red-50 border-l-4 border-red-500 rounded text-center">
                <span className="text-red-700 text-xs font-bold uppercase">
                  {error}
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
                  placeholder="ID ou Email Administrativo"
                  disabled={isLoading}
                />
              </div>

              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400 pr-10"
                  placeholder="Senha de Acesso"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  disabled={isLoading}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 border border-transparent rounded-lg shadow-md text-sm font-bold text-white bg-slate-800 hover:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-900 disabled:opacity-70 transition-all duration-200 uppercase tracking-wider"
              >
                {isLoading ? 'Autenticando...' : 'Entrar no Sistema'}
              </button>
            </form>
          </div>
          
          {/* Rodapé do Card - Área segura */}
          <div className="bg-slate-50 p-3 border-t border-slate-100 flex justify-center items-center gap-2 text-slate-400">
             <ShieldCheck size={14} />
             <span className="text-[10px] font-semibold uppercase">Ambiente Seguro</span>
          </div>
        </div>

      </div>
    </div>
  );
};