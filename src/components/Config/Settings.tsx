import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../hooks/useSupabase';
import type { PartnerBanner } from '../../types';
import {
  Save,
  Calendar,
  Sun,
  Navigation,
  Plus,
  Trash2,
  DollarSign,
  Info,
  Image as ImageIcon,
  ExternalLink,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  XCircle,
  Upload,
  Settings as SettingsIcon,
  Clock,
  RefreshCw,
  HelpCircle,
  ChevronUp,
  ChevronDown,
  BarChart3,
  Zap,
  Sparkles,
  Layers,
  Moon,
  Sun as SunIcon,
  Flame,
  Shield,
  TrendingUp,
  Edit,
  Pencil,
} from 'lucide-react';

const PARTNER_BUCKET = 'partner-banners';

// ============================================================================
// TIPOS
// ============================================================================

interface ConfiguracaoTarifa {
  id: string;
  tarifa_base_km: number;
  valor_minimo: number;
  multiplicador_noturno: number;
  multiplicador_fim_semana_dia: number;
  multiplicador_fim_semana_noite: number;
  multiplicador_alta_demanda: number;
  threshold_alta_demanda: number;
  taxa_categoria_comum: number;
  taxa_categoria_pet: number;
  taxa_categoria_prime: number;
  taxa_categoria_executivo: number;
  categorias_ativas: string[];
  valor_taxa_parada: number;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// UTILS
// ============================================================================

function extFromFile(file: File) {
  const name = file.name || '';
  const dot = name.lastIndexOf('.');
  if (dot >= 0) return name.slice(dot + 1).toLowerCase();
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/jpeg') return 'jpg';
  if (file.type === 'image/webp') return 'webp';
  return 'png';
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);
}

function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// ============================================================================
// COMPONENTES MODULARIZADOS
// ============================================================================

// ==================== HEADER ====================
interface HeaderProps {
  title: string;
  subtitle: string;
  onSave: () => void;
  isSaving: boolean;
}

const Header: React.FC<HeaderProps> = ({ title, subtitle, onSave, isSaving }) => (
  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
    <div>
      <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
        <SettingsIcon size={24} className="text-blue-600" />
        {title}
      </h2>
      <p className="text-slate-500 flex items-center gap-1 mt-1">
        <Info size={14} />
        {subtitle}
      </p>
    </div>
    <button
      onClick={onSave}
      disabled={isSaving}
      className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-2.5 rounded-lg hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 font-medium shadow-sm transition-all transform hover:scale-105 active:scale-95"
    >
      <Save size={18} />
      {isSaving ? 'Salvando...' : 'Salvar Alterações'}
    </button>
  </div>
);

// ==================== PRICING MODEL ====================
interface PricingModelProps {
  config: ConfiguracaoTarifa;
  setConfig: (config: ConfiguracaoTarifa) => void;
}

const PricingModel: React.FC<PricingModelProps> = ({ config, setConfig }) => (
  <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-all">
    <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
      <DollarSign size={20} className="text-green-600" /> 
      Tarifas e Preços
      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full ml-2">
        BoraAli
      </span>
    </h3>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label className="block text-sm font-semibold text-slate-700 mb-1 flex items-center gap-1">
          <Navigation size={14} /> Tarifa Base por KM
        </label>
        <div className="relative">
          <span className="absolute left-3 top-2.5 text-slate-500">R$</span>
          <input
            type="number"
            step="0.01"
            value={config.tarifa_base_km}
            onChange={(e) => setConfig({ ...config, tarifa_base_km: parseFloat(e.target.value) })}
            className="w-full pl-8 p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all hover:border-blue-300"
          />
        </div>
        <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
          <Info size={12} /> Valor cobrado por quilômetro rodado
        </p>
      </div>

      <div>
        <label className="block text-sm font-semibold text-slate-700 mb-1 flex items-center gap-1">
          <Shield size={14} /> Valor Mínimo
        </label>
        <div className="relative">
          <span className="absolute left-3 top-2.5 text-slate-500">R$</span>
          <input
            type="number"
            step="0.50"
            value={config.valor_minimo}
            onChange={(e) => setConfig({ ...config, valor_minimo: parseFloat(e.target.value) })}
            className="w-full pl-8 p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all hover:border-blue-300"
          />
        </div>
        <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
          <Info size={12} /> Valor mínimo para qualquer corrida
        </p>
      </div>

      <div>
        <label className="block text-sm font-semibold text-slate-700 mb-1 flex items-center gap-1">
          <DollarSign size={14} /> Taxa de Parada
        </label>
        <div className="relative">
          <span className="absolute left-3 top-2.5 text-slate-500">R$</span>
          <input
            type="number"
            step="0.50"
            value={config.valor_taxa_parada}
            onChange={(e) => setConfig({ ...config, valor_taxa_parada: parseFloat(e.target.value) })}
            className="w-full pl-8 p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all hover:border-blue-300"
          />
        </div>
        <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
          <Info size={12} /> Taxa adicional para paradas intermediárias
        </p>
      </div>

      <div>
        <label className="block text-sm font-semibold text-slate-700 mb-1 flex items-center gap-1">
          <TrendingUp size={14} /> Demanda Alta (Threshold)
        </label>
        <input
          type="number"
          value={config.threshold_alta_demanda}
          onChange={(e) => setConfig({ ...config, threshold_alta_demanda: parseInt(e.target.value) })}
          className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all hover:border-blue-300"
        />
        <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
          <Info size={12} /> Número de motoristas para ativar alta demanda
        </p>
      </div>
    </div>
  </div>
);

// ==================== MULTIPLIERS ====================
interface MultipliersProps {
  config: ConfiguracaoTarifa;
  setConfig: (config: ConfiguracaoTarifa) => void;
}

const Multipliers: React.FC<MultipliersProps> = ({ config, setConfig }) => {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-all">
      <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
        <Zap size={20} className="text-yellow-500" /> 
        Multiplicadores Dinâmicos
        <div className="relative">
          <HelpCircle 
            size={16} 
            className="text-slate-400 cursor-help"
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
          />
          {showTooltip && (
            <div className="absolute left-0 top-6 w-48 p-2 bg-slate-800 text-white text-xs rounded-lg shadow-xl z-10">
              Multiplicadores aplicados ao valor base em condições especiais
            </div>
          )}
        </div>
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-lg border border-slate-200 bg-gradient-to-r from-blue-50 to-white hover:border-blue-300 transition-all">
          <div className="flex items-center gap-2 mb-2">
            <Moon size={18} className="text-blue-600" />
            <label className="font-semibold text-slate-700">Modo Noturno</label>
          </div>
          <div className="relative">
            <input
              type="number"
              step="0.01"
              value={config.multiplicador_noturno}
              onChange={(e) => setConfig({ ...config, multiplicador_noturno: parseFloat(e.target.value) })}
              className="w-full p-2 border border-slate-300 rounded-lg pr-12 focus:ring-2 focus:ring-blue-500 outline-none"
            />
            <span className="absolute right-3 top-2 text-sm font-bold text-blue-600">x</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Aplicado entre 22h e 6h</p>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 bg-gradient-to-r from-yellow-50 to-white hover:border-yellow-300 transition-all">
          <div className="flex items-center gap-2 mb-2">
            <SunIcon size={18} className="text-yellow-600" />
            <label className="font-semibold text-slate-700">Fim de Semana (Dia)</label>
          </div>
          <div className="relative">
            <input
              type="number"
              step="0.01"
              value={config.multiplicador_fim_semana_dia}
              onChange={(e) => setConfig({ ...config, multiplicador_fim_semana_dia: parseFloat(e.target.value) })}
              className="w-full p-2 border border-slate-300 rounded-lg pr-12 focus:ring-2 focus:ring-yellow-500 outline-none"
            />
            <span className="absolute right-3 top-2 text-sm font-bold text-yellow-600">x</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Sábado e Domingo (6h-18h)</p>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 bg-gradient-to-r from-purple-50 to-white hover:border-purple-300 transition-all">
          <div className="flex items-center gap-2 mb-2">
            <Moon size={18} className="text-purple-600" />
            <label className="font-semibold text-slate-700">Fim de Semana (Noite)</label>
          </div>
          <div className="relative">
            <input
              type="number"
              step="0.01"
              value={config.multiplicador_fim_semana_noite}
              onChange={(e) => setConfig({ ...config, multiplicador_fim_semana_noite: parseFloat(e.target.value) })}
              className="w-full p-2 border border-slate-300 rounded-lg pr-12 focus:ring-2 focus:ring-purple-500 outline-none"
            />
            <span className="absolute right-3 top-2 text-sm font-bold text-purple-600">x</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Sábado e Domingo (18h-6h)</p>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 bg-gradient-to-r from-red-50 to-white hover:border-red-300 transition-all">
          <div className="flex items-center gap-2 mb-2">
            <Flame size={18} className="text-red-600" />
            <label className="font-semibold text-slate-700">Alta Demanda</label>
          </div>
          <div className="relative">
            <input
              type="number"
              step="0.01"
              value={config.multiplicador_alta_demanda}
              onChange={(e) => setConfig({ ...config, multiplicador_alta_demanda: parseFloat(e.target.value) })}
              className="w-full p-2 border border-slate-300 rounded-lg pr-12 focus:ring-2 focus:ring-red-500 outline-none"
            />
            <span className="absolute right-3 top-2 text-sm font-bold text-red-600">x</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Quando motoristas &gt; {config.threshold_alta_demanda}</p>
        </div>
      </div>

      <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
        <h4 className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-1">
          <BarChart3 size={12} /> Resumo dos Multiplicadores
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="bg-white p-2 rounded border">
            <p className="text-xs text-slate-500">🌙 Noturno</p>
            <p className="font-bold text-blue-600">{config.multiplicador_noturno}x</p>
          </div>
          <div className="bg-white p-2 rounded border">
            <p className="text-xs text-slate-500">☀️ FDS Dia</p>
            <p className="font-bold text-yellow-600">{config.multiplicador_fim_semana_dia}x</p>
          </div>
          <div className="bg-white p-2 rounded border">
            <p className="text-xs text-slate-500">🌙 FDS Noite</p>
            <p className="font-bold text-purple-600">{config.multiplicador_fim_semana_noite}x</p>
          </div>
          <div className="bg-white p-2 rounded border">
            <p className="text-xs text-slate-500">🔥 Alta Demanda</p>
            <p className="font-bold text-red-600">{config.multiplicador_alta_demanda}x</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== CATEGORIES ====================
interface CategoriesProps {
  config: ConfiguracaoTarifa;
  setConfig: (config: ConfiguracaoTarifa) => void;
}

const Categories: React.FC<CategoriesProps> = ({ config, setConfig }) => {
  const categories = [
    { id: 'comum', label: 'Comum', icon: '🚗', color: 'blue' },
    { id: 'pet', label: 'Pet', icon: '🐕', color: 'green' },
    { id: 'prime', label: 'Prime', icon: '⭐', color: 'purple' },
    { id: 'executivo', label: 'Executivo', icon: '💼', color: 'indigo' },
  ];

  const toggleCategory = (id: string) => {
    const current = config.categorias_ativas || [];
    const updated = current.includes(id) 
      ? current.filter(c => c !== id)
      : [...current, id];
    setConfig({ ...config, categorias_ativas: updated });
  };

  const updateTaxa = (id: string, value: number) => {
    const key = `taxa_categoria_${id}` as keyof ConfiguracaoTarifa;
    setConfig({ ...config, [key]: value });
  };

  const getTaxa = (id: string) => {
    const key = `taxa_categoria_${id}` as keyof ConfiguracaoTarifa;
    return config[key] as number || 0;
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-all">
      <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
        <Layers size={20} className="text-indigo-600" /> 
        Categorias de Corrida
        <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full">
          {config.categorias_ativas?.length || 0} ativas
        </span>
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {categories.map((cat) => {
          const isActive = config.categorias_ativas?.includes(cat.id) || false;
          const taxa = getTaxa(cat.id);

          return (
            <div
              key={cat.id}
              className={`p-4 rounded-lg border-2 transition-all transform hover:scale-[1.02] ${
                isActive
                  ? `border-${cat.color}-500 bg-${cat.color}-50 shadow-md`
                  : 'border-slate-200 bg-white opacity-60 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{cat.icon}</span>
                  <span className="font-bold text-slate-700">{cat.label}</span>
                </div>

                <button
                  onClick={() => toggleCategory(cat.id)}
                  className={`p-1.5 rounded-lg transition-all ${
                    isActive
                      ? 'bg-green-100 text-green-700 hover:bg-green-200'
                      : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  {isActive ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Taxa adicional:</span>
                <div className="relative flex-1">
                  <span className="absolute left-2 top-1.5 text-xs text-slate-500">R$</span>
                  <input
                    type="number"
                    step="0.50"
                    value={taxa}
                    onChange={(e) => updateTaxa(cat.id, parseFloat(e.target.value) || 0)}
                    disabled={!isActive}
                    className={`w-full pl-7 p-1.5 text-sm border rounded-lg focus:ring-2 outline-none transition-all ${
                      isActive
                        ? `border-${cat.color}-300 focus:ring-${cat.color}-500`
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  />
                </div>
              </div>

              {isActive && (
                <p className="text-xs text-slate-500 mt-1">
                  Corridas {cat.label.toLowerCase()} com taxa extra de {formatCurrency(taxa)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ==================== PARTNERS (COM EDIT) ====================
interface PartnersProps {
  partners: PartnerBanner[];
  onAdd: (data: any) => Promise<void>;
  onEdit: (id: string, data: any) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleActive: (id: string, isActive: boolean) => Promise<void>;
  onMoveUp: (id: string) => Promise<void>;
  onMoveDown: (id: string) => Promise<void>;
}

const Partners: React.FC<PartnersProps> = ({ 
  partners, 
  onAdd, 
  onEdit,
  onDelete, 
  onToggleActive,
  onMoveUp,
  onMoveDown 
}) => {
  const [showForm, setShowForm] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingPartner, setEditingPartner] = useState<PartnerBanner | null>(null);
  
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [ordem, setOrdem] = useState(0);
  const [ativo, setAtivo] = useState(true);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState('');

  const partnersSorted = useMemo(() => {
    return [...partners].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }, [partners]);

  useEffect(() => {
    if (!bannerFile) {
      setBannerPreview('');
      return;
    }
    const url = URL.createObjectURL(bannerFile);
    setBannerPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [bannerFile]);

  // ===== ABRIR EDIT =====
  const handleOpenEdit = (partner: PartnerBanner) => {
    setEditingPartner(partner);
    setTitulo(partner.title || '');
    setDescricao(partner.description || '');
    setLinkUrl(partner.target_url || '');
    setOrdem(partner.sort_order || 0);
    setAtivo(partner.is_active ?? true);
    setUploadedUrl(partner.image_url || '');
    setBannerPreview(partner.image_url || '');
    setBannerFile(null);
    setShowEditModal(true);
  };

  // ===== FECHAR EDIT =====
  const handleCloseEdit = () => {
    setShowEditModal(false);
    setEditingPartner(null);
    setTitulo('');
    setDescricao('');
    setLinkUrl('');
    setOrdem(0);
    setAtivo(true);
    setBannerFile(null);
    setBannerPreview('');
    setUploadedUrl('');
  };

  // ===== UPLOAD =====
  const handleUpload = async () => {
    if (!bannerFile) {
      alert('Selecione uma imagem de banner primeiro.');
      return;
    }

    try {
      setUploading(true);

      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) {
        alert('Você precisa estar logado para subir banner.');
        return;
      }

      const ext = extFromFile(bannerFile);
      const filePath = `banners/${Date.now()}-${Math.random().toString(16).slice(2)}.${ext}`;

      const { error: uploadError } = await supabase
        .storage
        .from(PARTNER_BUCKET)
        .upload(filePath, bannerFile, {
          cacheControl: '3600',
          upsert: false,
          contentType: bannerFile.type || undefined
        });

      if (uploadError) throw uploadError;

      const { data: pub } = supabase.storage.from(PARTNER_BUCKET).getPublicUrl(filePath);
      const publicUrl = pub?.publicUrl || '';

      if (!publicUrl) {
        throw new Error('Não foi possível gerar URL pública do banner.');
      }

      setUploadedUrl(publicUrl);
      alert('Banner enviado com sucesso!');
    } catch (err) {
      console.error(err);
      alert('Erro ao enviar banner. Verifique o bucket "partner-banners" e as policies.');
    } finally {
      setUploading(false);
    }
  };

  // ===== SUBMIT NOVO =====
  const handleSubmit = async () => {
    if (!titulo.trim()) {
      alert('Preencha o Título do banner.');
      return;
    }

    if (!uploadedUrl) {
      alert('Você precisa subir a imagem do banner antes de salvar.');
      return;
    }

    await onAdd({
      titulo: titulo.trim(),
      descricao: descricao.trim() || null,
      imagem_url: uploadedUrl,
      link_url: linkUrl.trim() || null,
      ordem: ordem,
      ativo: ativo
    });

    setTitulo('');
    setDescricao('');
    setLinkUrl('');
    setOrdem(partners.length);
    setAtivo(true);
    setBannerFile(null);
    setBannerPreview('');
    setUploadedUrl('');
    setShowForm(false);
  };

  // ===== SUBMIT EDIT =====
  const handleEditSubmit = async () => {
    if (!editingPartner) return;
    if (!titulo.trim()) {
      alert('Preencha o Título do banner.');
      return;
    }

    if (!uploadedUrl) {
      alert('A imagem do banner é obrigatória.');
      return;
    }

    await onEdit(editingPartner.id, {
      titulo: titulo.trim(),
      descricao: descricao.trim() || null,
      imagem_url: uploadedUrl,
      link_url: linkUrl.trim() || null,
      ordem: ordem,
      ativo: ativo
    });

    handleCloseEdit();
  };

  return (
    <>
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-all">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <ImageIcon size={20} className="text-indigo-600" /> 
            Banners Parceiros
            <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full">
              {partners.length} banners
            </span>
          </h3>
          
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all transform hover:scale-105"
          >
            {showForm ? <ChevronUp size={16} /> : <Plus size={16} />}
            {showForm ? 'Fechar' : 'Novo Banner'}
          </button>
        </div>

        {/* FORMULÁRIO DE NOVO BANNER */}
        {showForm && (
          <div className="mb-6 p-4 bg-gradient-to-br from-indigo-50 to-white rounded-lg border border-indigo-200 animate-fadeIn">
            <h4 className="font-bold text-indigo-800 mb-3 flex items-center gap-1">
              <Sparkles size={16} /> Novo Banner Parceiro
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Título <span className="text-red-500">*</span>
                </label>
                <input
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="Ex: Papelaria Central"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ordem de Exibição</label>
                <input
                  type="number"
                  value={ordem}
                  onChange={(e) => setOrdem(parseInt(e.target.value || '0', 10))}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="0"
                />
                <p className="text-xs text-slate-400 mt-1">Menor número = aparece primeiro</p>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Descrição</label>
                <input
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="Breve descrição do parceiro"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Link de Destino</label>
                <input
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="https://instagram.com/parceiro"
                />
                <p className="text-xs text-slate-400 mt-1">URL para onde o usuário será redirecionado ao clicar</p>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Imagem do Banner <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleUpload}
                    disabled={!bannerFile || uploading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-all transform hover:scale-105"
                  >
                    <Upload size={16} />
                    {uploading ? 'Enviando...' : 'Subir banner'}
                  </button>
                </div>

                <div className="mt-3 flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <div className="w-32 h-20 rounded-lg border bg-white overflow-hidden flex items-center justify-center">
                    {bannerPreview ? (
                      <img src={bannerPreview} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs text-slate-400">Preview</span>
                    )}
                  </div>
                  <div className="text-xs">
                    {uploadedUrl ? (
                      <div className="flex items-center gap-2 text-green-600">
                        <CheckCircle2 size={16} />
                        <span>Banner enviado com sucesso!</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-slate-400">
                        <XCircle size={16} />
                        <span>Aguardando upload</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-2 p-2 bg-blue-50 rounded-lg border border-blue-100">
                  <p className="text-xs text-blue-700 flex items-center gap-1">
                    <Info size={12} />
                    <span>Recomendação: Imagem 1200x400px (proporção 3:1) - Máx. 2MB</span>
                  </p>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setAtivo(!ativo)}
                    className={`px-4 py-2 rounded-lg border text-sm font-semibold flex items-center gap-2 transition-all ${
                      ativo
                        ? 'bg-green-50 border-green-200 text-green-700 hover:bg-green-100'
                        : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {ativo ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                    {ativo ? 'Ativo (visível)' : 'Inativo (oculto)'}
                  </button>
                  <span className="text-xs text-slate-400">
                    {ativo ? 'Banner será exibido no app' : 'Banner ficará oculto'}
                  </span>
                </div>
              </div>

              <div className="md:col-span-2 flex justify-end gap-3">
                <button
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSubmit}
                  className="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-6 py-2 rounded-lg hover:from-indigo-700 hover:to-indigo-800 shadow-sm flex items-center gap-2 transition-all transform hover:scale-105"
                >
                  <Plus size={18} />
                  Salvar Banner
                </button>
              </div>
            </div>
          </div>
        )}

        {/* LISTA DE BANNERS */}
        <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
          {partnersSorted.map((p) => (
            <div
              key={p.id}
              className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white rounded-lg border border-slate-100 hover:border-indigo-300 hover:shadow-md transition-all animate-fadeIn"
            >
              <div className="flex items-start gap-3">
                <div className="w-24 h-14 rounded-md bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center">
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.title} className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon size={20} className="text-slate-300" />
                  )}
                </div>

                <div>
                  <div className="font-semibold text-slate-800 flex items-center gap-2">
                    {p.title || 'Sem título'}
                    {p.is_active ? (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <CheckCircle2 size={10} /> ativo
                      </span>
                    ) : (
                      <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <XCircle size={10} /> inativo
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-1">
                    <span className="bg-slate-100 px-2 py-0.5 rounded flex items-center gap-1">
                      <Layers size={10} /> ordem: {p.sort_order ?? 0}
                    </span>
                    <span className="bg-slate-100 px-2 py-0.5 rounded flex items-center gap-1">
                      <Clock size={10} /> criado: {formatDate(p.created_at || new Date())}
                    </span>
                    {p.target_url && (
                      <a
                        href={p.target_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                      >
                        <ExternalLink size={10} /> link
                      </a>
                    )}
                  </div>

                  {p.description && (
                    <p className="text-xs text-slate-400 mt-1 truncate max-w-[200px]">
                      {p.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 justify-end">
                <button
                  onClick={() => handleOpenEdit(p)}
                  className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50 transition-all"
                  title="Editar banner"
                >
                  <Pencil size={14} />
                </button>

                <button
                  onClick={() => onMoveUp(p.id)}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition-all opacity-0 group-hover:opacity-100"
                  title="Subir ordem"
                >
                  <ArrowUp size={14} />
                </button>

                <button
                  onClick={() => onMoveDown(p.id)}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition-all opacity-0 group-hover:opacity-100"
                  title="Descer ordem"
                >
                  <ArrowDown size={14} />
                </button>

                <button
                  onClick={() => onToggleActive(p.id, !p.is_active)}
                  className={`px-2 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                    p.is_active
                      ? 'border-green-200 bg-green-50 text-green-700 hover:bg-green-100'
                      : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {p.is_active ? 'Ativo' : 'Inativo'}
                </button>

                <button
                  onClick={() => onDelete(p.id)}
                  className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-all"
                  title="Excluir"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}

          {partnersSorted.length === 0 && !showForm && (
            <div className="text-center py-12 text-slate-400 bg-slate-50 rounded-lg border border-dashed border-slate-200">
              <ImageIcon size={48} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">Nenhum banner cadastrado</p>
              <button
                onClick={() => setShowForm(true)}
                className="mt-3 text-xs bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-all"
              >
                Adicionar Primeiro Banner
              </button>
            </div>
          )}
        </div>

        {partners.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="bg-slate-50 p-2 rounded">
                <p className="text-slate-500">Total</p>
                <p className="font-bold text-indigo-700">{partners.length}</p>
              </div>
              <div className="bg-green-50 p-2 rounded">
                <p className="text-slate-500">Ativos</p>
                <p className="font-bold text-green-700">{partners.filter(p => p.is_active).length}</p>
              </div>
              <div className="bg-slate-50 p-2 rounded">
                <p className="text-slate-500">Inativos</p>
                <p className="font-bold text-slate-600">{partners.filter(p => !p.is_active).length}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ===== MODAL DE EDIÇÃO ===== */}
      {showEditModal && editingPartner && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Edit size={20} className="text-indigo-600" />
                Editar Banner
              </h3>
              <button
                onClick={handleCloseEdit}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <XCircle size={24} className="text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Título <span className="text-red-500">*</span>
                </label>
                <input
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ordem de Exibição</label>
                <input
                  type="number"
                  value={ordem}
                  onChange={(e) => setOrdem(parseInt(e.target.value || '0', 10))}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Descrição</label>
                <input
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Link de Destino</label>
                <input
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="https://..."
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Imagem do Banner</label>
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleUpload}
                    disabled={!bannerFile || uploading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-all transform hover:scale-105"
                  >
                    <Upload size={16} />
                    {uploading ? 'Enviando...' : 'Trocar imagem'}
                  </button>
                </div>

                <div className="mt-3 flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <div className="w-32 h-20 rounded-lg border bg-white overflow-hidden flex items-center justify-center">
                    {bannerPreview ? (
                      <img src={bannerPreview} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs text-slate-400">Preview</span>
                    )}
                  </div>
                  <div className="text-xs">
                    {uploadedUrl ? (
                      <div className="flex items-center gap-2 text-green-600">
                        <CheckCircle2 size={16} />
                        <span>Imagem OK</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-slate-400">
                        <XCircle size={16} />
                        <span>Selecione uma imagem</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setAtivo(!ativo)}
                    className={`px-4 py-2 rounded-lg border text-sm font-semibold flex items-center gap-2 transition-all ${
                      ativo
                        ? 'bg-green-50 border-green-200 text-green-700 hover:bg-green-100'
                        : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {ativo ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                    {ativo ? 'Ativo (visível)' : 'Inativo (oculto)'}
                  </button>
                  <span className="text-xs text-slate-400">
                    {ativo ? 'Banner será exibido no app' : 'Banner ficará oculto'}
                  </span>
                </div>
              </div>

              <div className="md:col-span-2 flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  onClick={handleCloseEdit}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleEditSubmit}
                  className="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-6 py-2 rounded-lg hover:from-indigo-700 hover:to-indigo-800 shadow-sm flex items-center gap-2 transition-all transform hover:scale-105"
                >
                  <Save size={18} />
                  Salvar Alterações
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export const Settings: React.FC = () => {
  const [config, setConfig] = useState<ConfiguracaoTarifa | null>(null);
  const [partners, setPartners] = useState<PartnerBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);

      // Configurações de tarifa
      const { data: configData, error: configError } = await supabase
        .from('configuracoes_tarifa')
        .select('*')
        .limit(1)
        .single();

      if (configError && configError.code !== 'PGRST116') {
        console.error('Erro config:', configError);
      }

      if (!configData) {
        const defaultConfig: ConfiguracaoTarifa = {
          id: 'temp',
          tarifa_base_km: 3.15,
          valor_minimo: 8.00,
          multiplicador_noturno: 1.30,
          multiplicador_fim_semana_dia: 1.10,
          multiplicador_fim_semana_noite: 1.50,
          multiplicador_alta_demanda: 1.20,
          threshold_alta_demanda: 30,
          taxa_categoria_comum: 0.00,
          taxa_categoria_pet: 5.00,
          taxa_categoria_prime: 8.00,
          taxa_categoria_executivo: 12.00,
          categorias_ativas: ['comum', 'pet', 'prime', 'executivo'],
          valor_taxa_parada: 3.00,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        setConfig(defaultConfig);
      } else {
        setConfig(configData);
      }

      // Banners
      const { data: partnersData } = await supabase
        .from('banners_parceiros')
        .select('*')
        .order('ordem', { ascending: true })
        .order('created_at', { ascending: true });

      if (partnersData) {
        setPartners(partnersData.map((b: any) => ({
          id: b.id,
          title: b.titulo,
          description: b.descricao,
          image_url: b.imagem_url,
          target_url: b.link_url,
          sort_order: b.ordem,
          is_active: b.ativo,
          created_at: b.created_at,
          updated_at: b.updated_at
        })));
      }

      setLastUpdated(new Date());
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);

    try {
      const { data: existing, error: checkError } = await supabase
        .from('configuracoes_tarifa')
        .select('id')
        .limit(1)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      const configData = {
        tarifa_base_km: config.tarifa_base_km,
        valor_minimo: config.valor_minimo,
        multiplicador_noturno: config.multiplicador_noturno,
        multiplicador_fim_semana_dia: config.multiplicador_fim_semana_dia,
        multiplicador_fim_semana_noite: config.multiplicador_fim_semana_noite,
        multiplicador_alta_demanda: config.multiplicador_alta_demanda,
        threshold_alta_demanda: config.threshold_alta_demanda,
        taxa_categoria_comum: config.taxa_categoria_comum,
        taxa_categoria_pet: config.taxa_categoria_pet,
        taxa_categoria_prime: config.taxa_categoria_prime,
        taxa_categoria_executivo: config.taxa_categoria_executivo,
        categorias_ativas: config.categorias_ativas,
        valor_taxa_parada: config.valor_taxa_parada,
        updated_at: new Date().toISOString()
      };

      let error;
      if (existing) {
        const { error: updateError } = await supabase
          .from('configuracoes_tarifa')
          .update(configData)
          .eq('id', existing.id);
        error = updateError;
      } else {
        const { error: insertError } = await supabase
          .from('configuracoes_tarifa')
          .insert([configData]);
        error = insertError;
      }

      if (error) throw error;

      alert('Configurações salvas com sucesso!');
      fetchData();
    } catch (error) {
      console.error(error);
      alert('Erro ao salvar configurações.');
    } finally {
      setSaving(false);
    }
  };

  // ===== BANNER: ADD =====
  const handleAddPartner = async (data: any) => {
    try {
      const { error } = await supabase
        .from('banners_parceiros')
        .insert([data])
        .select()
        .single();

      if (error) throw error;
      fetchData();
    } catch (err) {
      console.error(err);
      alert('Erro ao adicionar banner.');
    }
  };

  // ===== BANNER: EDIT =====
  const handleEditPartner = async (id: string, data: any) => {
    try {
      const { error } = await supabase
        .from('banners_parceiros')
        .update({
          titulo: data.titulo,
          descricao: data.descricao,
          imagem_url: data.imagem_url,
          link_url: data.link_url,
          ordem: data.ordem,
          ativo: data.ativo,
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;
      alert('Banner atualizado com sucesso!');
      fetchData();
    } catch (err) {
      console.error(err);
      alert('Erro ao editar banner.');
    }
  };

  // ===== BANNER: DELETE =====
  const handleDeletePartner = async (id: string) => {
    if (!confirm('Excluir este banner?')) return;
    try {
      await supabase.from('banners_parceiros').delete().eq('id', id);
      setPartners(prev => prev.filter(p => p.id !== id));
    } catch (err) {
      console.error(err);
      alert('Erro ao excluir banner.');
    }
  };

  // ===== BANNER: TOGGLE ACTIVE =====
  const handleTogglePartnerActive = async (id: string, is_active: boolean) => {
    try {
      await supabase.from('banners_parceiros').update({ ativo: is_active }).eq('id', id);
      setPartners(prev => prev.map(p => (p.id === id ? { ...p, is_active } : p)));
    } catch (err) {
      console.error(err);
      alert('Erro ao atualizar status do banner.');
    }
  };

  // ===== BANNER: UPDATE ORDER =====
  const handleUpdatePartnerSortOrder = async (id: string, ordem: number) => {
    try {
      await supabase.from('banners_parceiros').update({ ordem }).eq('id', id);
      setPartners(prev => prev.map(p => (p.id === id ? { ...p, sort_order: ordem } : p)));
    } catch (err) {
      console.error(err);
      alert('Erro ao atualizar ordem.');
    }
  };

  const handleMovePartner = async (id: string, dir: 'up' | 'down') => {
    const list = [...partners].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const idx = list.findIndex(p => p.id === id);
    if (idx < 0) return;

    const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= list.length) return;

    const a = list[idx];
    const b = list[swapIdx];

    const aOrder = a.sort_order ?? 0;
    const bOrder = b.sort_order ?? 0;

    await handleUpdatePartnerSortOrder(a.id, bOrder);
    await handleUpdatePartnerSortOrder(b.id, aOrder);
  };

  if (loading || !config) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px]">
        <div className="relative">
          <div className="h-16 w-16 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600"></div>
          <RefreshCw size={24} className="absolute top-5 left-5 text-blue-600 animate-pulse" />
        </div>
        <p className="mt-4 text-slate-600">Carregando configurações...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <Header 
        title="Configurações do Sistema - BoraAli"
        subtitle="Defina tarifas, multiplicadores, categorias e gerencie banners de parceiros"
        onSave={handleSaveConfig}
        isSaving={saving}
      />

      {lastUpdated && (
        <div className="flex items-center justify-end gap-2 text-xs text-slate-400">
          <Clock size={12} />
          Última atualização: {formatDate(lastUpdated)}
          <button onClick={fetchData} className="p-1 hover:text-blue-600 transition-colors">
            <RefreshCw size={12} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="space-y-6">
          <PricingModel config={config} setConfig={setConfig} />
          <Multipliers config={config} setConfig={setConfig} />
          <Categories config={config} setConfig={setConfig} />
        </div>

        <div className="space-y-6">
          <Partners 
            partners={partners}
            onAdd={handleAddPartner}
            onEdit={handleEditPartner}
            onDelete={handleDeletePartner}
            onToggleActive={handleTogglePartnerActive}
            onMoveUp={(id) => handleMovePartner(id, 'up')}
            onMoveDown={(id) => handleMovePartner(id, 'down')}
          />
        </div>
      </div>

      <div className="bg-gradient-to-r from-slate-50 to-white p-4 rounded-lg border border-slate-200">
        <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
          <BarChart3 size={16} className="text-blue-600" />
          Resumo das Configurações Atuais
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-500">Tarifa Base KM</p>
            <p className="font-semibold">{formatCurrency(config.tarifa_base_km)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Valor Mínimo</p>
            <p className="font-semibold">{formatCurrency(config.valor_minimo)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Taxa de Parada</p>
            <p className="font-semibold">{formatCurrency(config.valor_taxa_parada)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Categorias Ativas</p>
            <p className="font-semibold text-sm">
              {config.categorias_ativas?.map(c => (
                <span key={c} className="inline-block mr-1 px-2 py-0.5 bg-slate-100 rounded text-xs">
                  {c}
                </span>
              ))}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};