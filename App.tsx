
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { 
  Category, 
  Quality, 
  AgeGroup, 
  PaymentMethod, 
  OrderItem,
  OrderReceipt,
  CustomerInfo
} from './types';
import { PRICING_LIST, PRODUCT_CONFIGS, CONTACT_INFO, SHIPPING_OPTIONS } from './constants';
import { getOrderAssistance, generateDesignPreview, verifyPaymentProof, VerificationResult } from './services/geminiService';

const IconCheck = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>;
const IconTrash = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>;
const IconWhatsapp = () => <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.246 2.248 3.484 5.232 3.483 8.413-.003 6.557-5.338 11.892-11.893 11.892-1.997-.001-3.951-.5-5.688-1.448l-6.308 1.654zm6.757-4.791c1.512.893 3.435 1.408 5.135 1.408 5.465 0 9.907-4.441 9.909-9.906.002-5.465-4.439-9.907-9.905-9.907-2.656 0-5.155 1.033-7.033 2.911-1.878 1.878-2.91 4.377-2.91 7.034-.001 1.751.485 3.456 1.404 4.965l-.926 3.382 3.466-.907zm11.352-5.021c-.301-.15-.178-.363-.782-.663-.604-.3-1.056-.519-1.206-.519-.15 0-.263.075-.375.225-.113.15-.438.541-.538.653-.1.113-.2.126-.501-.023-.301-.15-1.267-.467-2.413-1.486-.892-.796-1.492-1.779-1.667-2.079-.175-.3-.019-.463.131-.612.135-.133.301-.351.451-.526.15-.175.2-.3.3-.5.1-.2.05-.375-.025-.526-.075-.15-.638-1.541-.875-2.112-.231-.557-.462-.482-.638-.491-.165-.008-.354-.01-.544-.01s-.5.071-.762.355c-.263.284-1.001.979-1.001 2.39s1.025 2.776 1.168 2.969c.143.193 2.017 3.08 4.885 4.322.683.296 1.214.472 1.628.604.685.218 1.309.187 1.802.114.549-.081 1.687-.69 1.926-1.356.239-.665.239-1.235.168-1.356-.071-.121-.263-.197-.563-.347z"/></svg>;
const IconMagic = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>;

const App: React.FC = () => {
  const [currentItem, setCurrentItem] = useState<Omit<OrderItem, 'id' | 'unitPrice' | 'totalPrice'>>({
    category: Category.TSHIRT,
    quality: Quality.ZARA,
    ageGroup: AgeGroup.ADULT,
    size: PRODUCT_CONFIGS[Category.TSHIRT].sizes[0],
    color: PRODUCT_CONFIGS[Category.TSHIRT].colors[0],
    frontDescription: '',
    backDescription: '',
    quantity: 1,
    width: 1,
    height: 1
  });

  const [basket, setBasket] = useState<OrderItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.MC_EXPRESS);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo>({
    name: '',
    phone: '',
    address: '',
    neighborhood: SHIPPING_OPTIONS[0].label,
    shippingCost: SHIPPING_OPTIONS[0].price
  });
  
  const [aiTip, setAiTip] = useState<string>('');
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState<'frente' | 'costas' | null>(null);
  const [previews, setPreviews] = useState<{ frente: string | null, costas: string | null }>({ frente: null, costas: null });
  const [showSummary, setShowSummary] = useState(false);
  const [orderReceipt, setOrderReceipt] = useState<OrderReceipt | null>(null);
  const [paymentProof, setPaymentProof] = useState<string | null>(null);
  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [hasOpenedExpress, setHasOpenedExpress] = useState(false);
  const [isManager, setIsManager] = useState(false);
  const [notifications, setNotifications] = useState<{id: string, customer: string, total: number, paymentProof?: string}[]>([]);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // Initialize Socket.io
    socketRef.current = io();

    socketRef.current.on('new_order', (data) => {
      setNotifications(prev => [data, ...prev].slice(0, 5));
      
      // Browser Notification
      if (Notification.permission === "granted") {
        new Notification("Nova Encomenda SMVM!", {
          body: `Cliente: ${data.customer}\nValor: ${data.total.toLocaleString()} Kz`,
          icon: data.paymentProof || "/favicon.ico"
        });
      }

      // Play sound
      const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
      audio.play().catch(e => console.log("Audio play failed:", e));
    });

    // Request notification permission
    if (Notification.permission === "default") {
      Notification.requestPermission();
    }

    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  useEffect(() => {
    const config = PRODUCT_CONFIGS[currentItem.category];
    setCurrentItem(prev => ({ 
      ...prev, 
      size: config.sizes[0],
      color: config.colors[0],
      quality: [Category.LONA, Category.VINIL, Category.BOOKS].includes(currentItem.category) 
        ? Quality.ZARA 
        : prev.quality
    }));
    setPreviews({ frente: null, costas: null });
  }, [currentItem.category]);

  const currentUnitPrice = useMemo(() => {
    const itemPricing = PRICING_LIST.find(p => p.category === currentItem.category && p.quality === currentItem.quality);
    if (!itemPricing) return 0;
    if (itemPricing.perSqm && (currentItem.category === Category.LONA || currentItem.category === Category.VINIL)) {
      return itemPricing.perSqm * (currentItem.width || 1) * (currentItem.height || 1);
    }
    return currentItem.ageGroup === AgeGroup.ADULT ? itemPricing.adult : itemPricing.child;
  }, [currentItem]);

  const totalProductsPrice = useMemo(() => {
    return basket.reduce((acc, item) => acc + item.totalPrice, 0);
  }, [basket]);

  const finalTotalPrice = totalProductsPrice + customerInfo.shippingCost;

  const addToBasket = () => {
    const newItem: OrderItem = {
      ...currentItem,
      id: Math.random().toString(36).substr(2, 6).toUpperCase(),
      unitPrice: currentUnitPrice,
      totalPrice: currentUnitPrice * currentItem.quantity
    };
    setBasket([...basket, newItem]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const removeFromBasket = (id: string) => {
    setBasket(basket.filter(item => item.id !== id));
  };

  const handleNeighborhoodChange = (label: string) => {
    const option = SHIPPING_OPTIONS.find(o => o.label === label);
    if (option) {
      setCustomerInfo({ ...customerInfo, neighborhood: label, shippingCost: option.price });
    }
  };

  const handleAskAi = async () => {
    setIsLoadingAi(true);
    const contextItem = basket.length > 0 ? basket[basket.length - 1] : { ...currentItem, unitPrice: currentUnitPrice, totalPrice: 0, id: 'tmp' };
    const tip = await getOrderAssistance(contextItem as any);
    setAiTip(tip);
    setIsLoadingAi(false);
  };

  const handleGeneratePreview = async (position: 'frente' | 'costas') => {
    const description = position === 'frente' ? currentItem.frontDescription : currentItem.backDescription;
    if (!description) {
      alert("Escreva uma descrição primeiro para a IA!");
      return;
    }
    setIsGeneratingImage(position);
    const imageUrl = await generateDesignPreview(currentItem.category, currentItem.color, description, position);
    setPreviews(prev => ({ ...prev, [position]: imageUrl }));
    setIsGeneratingImage(null);
  };

  const finalizeOrder = (proof: string, vResult: VerificationResult) => {
    if (!customerInfo.name.trim()) {
      alert("Por favor, insira o seu nome!");
      return;
    }
    if (!customerInfo.phone.trim()) {
      alert("Por favor, insira o seu telemóvel!");
      return;
    }
    if (!customerInfo.address.trim()) {
      alert("Por favor, insira a sua morada!");
      return;
    }

    if (!vResult.isValid) {
      alert("O comprovativo anexado não é válido ou verdadeiro. Por favor, anexe um comprovativo real para avançar.");
      return;
    }

    const now = new Date();
    const formattedDate = `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()} ${now.getHours()}:${now.getMinutes().toString().padStart(2, '0')}`;
    const orderId = `SMVM-${Math.floor(1000 + Math.random() * 9000)}`;
    
    const receipt: OrderReceipt = {
      id: orderId,
      date: formattedDate,
      items: [...basket],
      customer: { ...customerInfo },
      subtotal: totalProductsPrice,
      total: finalTotalPrice,
      paymentMethod: paymentMethod,
      paymentProof: proof
    };
    
    // Send to backend for real-time notification
    fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(receipt)
    }).catch(err => console.error("Failed to notify backend:", err));

    // Generate WhatsApp Message
    let message = `*COMPROVATIVO DE ENCOMENDA SMVM*\n`;
    message += `--------------------------------\n`;
    message += `*ID:* ${receipt.id}\n`;
    message += `*DATA:* ${receipt.date}\n`;
    message += `--------------------------------\n`;
    message += `*CLIENTE:* ${receipt.customer.name}\n`;
    message += `*TEL:* ${receipt.customer.phone}\n`;
    message += `*MORADA:* ${receipt.customer.address}\n`;
    message += `*ENTREGA:* ${receipt.customer.neighborhood}\n`;
    message += `--------------------------------\n`;
    message += `*ITENS:*\n`;
    
    receipt.items.forEach((item, idx) => {
      message += `${idx + 1}. ${item.category} (${item.quality})\n`;
      message += `   Qtd: ${item.quantity} | Cor: ${item.color} | Tam: ${item.size}\n`;
      if (item.frontDescription) message += `   Frente: ${item.frontDescription}\n`;
      message += `   Valor: ${item.totalPrice.toLocaleString()} Kz\n\n`;
    });
    
    message += `--------------------------------\n`;
    message += `*PRODUTOS:* ${receipt.subtotal.toLocaleString()} Kz\n`;
    message += `*FRETE:* ${receipt.customer.shippingCost.toLocaleString()} Kz\n`;
    message += `*TOTAL GERAL: ${receipt.total.toLocaleString()} Kz*\n`;
    message += `--------------------------------\n`;
    message += `*PAGAMENTO:* ${paymentMethod}\n`;
    message += `*COMPROVANTE:* ANEXADO NO APP\n`;
    message += `*STATUS IA:* VERIFICADO ✅\n`;
    message += `*DETALHES:* ${vResult.reason}\n`;
    message += `--------------------------------\n`;
    message += `_SMVM - Marketing & Estampagem Elite_`;
    
    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/244944449026?text=${encoded}`, '_blank');

    setOrderReceipt(receipt);
    setShowSummary(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmOrder = () => {
    if (!paymentProof || !verificationResult) {
      alert("Por favor, anexe o comprovativo de pagamento antes de finalizar!");
      return;
    }
    finalizeOrder(paymentProof, verificationResult);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!customerInfo.name.trim() || !customerInfo.phone.trim() || !customerInfo.address.trim()) {
        alert("Por favor, preencha os seus dados (Nome, Telemóvel e Morada) antes de anexar o comprovativo!");
        return;
      }

      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        setPaymentProof(base64);
        
        // Start AI Verification
        setIsVerifying(true);
        const result = await verifyPaymentProof(base64, finalTotalPrice);
        setVerificationResult(result);
        setIsVerifying(false);

        // AUTO FINALIZE if valid
        if (result.isValid) {
          finalizeOrder(base64, result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const openExpressApp = () => {
    // Standard deep link for Multicaixa Express
    window.location.href = "multicaixaexpress://";
    setHasOpenedExpress(true);
    
    // Fallback/Instruction
    setTimeout(() => {
      alert("Se o aplicativo não abriu automaticamente, por favor abra o Multicaixa Express manualmente no seu telemóvel e realize o pagamento de " + finalTotalPrice.toLocaleString() + " Kz.");
    }, 1000);
  };

  const sendToWhatsApp = () => {
    if (!orderReceipt) return;
    
    let message = `*COMPROVATIVO DE ENCOMENDA SMVM*\n`;
    message += `--------------------------------\n`;
    message += `*ID:* ${orderReceipt.id}\n`;
    message += `*DATA:* ${orderReceipt.date}\n`;
    message += `--------------------------------\n`;
    message += `*CLIENTE:* ${orderReceipt.customer.name}\n`;
    message += `*TEL:* ${orderReceipt.customer.phone}\n`;
    message += `*MORADA:* ${orderReceipt.customer.address}\n`;
    message += `*ENTREGA:* ${orderReceipt.customer.neighborhood}\n`;
    message += `--------------------------------\n`;
    message += `*ITENS:*\n`;
    
    orderReceipt.items.forEach((item, idx) => {
      message += `${idx + 1}. ${item.category} (${item.quality})\n`;
      message += `   Qtd: ${item.quantity} | Cor: ${item.color} | Tam: ${item.size}\n`;
      if (item.frontDescription) message += `   Frente: ${item.frontDescription}\n`;
      message += `   Valor: ${item.totalPrice.toLocaleString()} Kz\n\n`;
    });
    
    message += `--------------------------------\n`;
    message += `*PRODUTOS:* ${orderReceipt.subtotal.toLocaleString()} Kz\n`;
    message += `*FRETE:* ${orderReceipt.customer.shippingCost.toLocaleString()} Kz\n`;
    message += `*TOTAL GERAL: ${orderReceipt.total.toLocaleString()} Kz*\n`;
    message += `--------------------------------\n`;
    message += `*PAGAMENTO:* ${paymentMethod}\n`;
    if (orderReceipt.paymentProof) {
      message += `*COMPROVANTE:* ANEXADO NO APP\n`;
      if (verificationResult) {
        message += `*STATUS IA:* ${verificationResult.isValid ? 'VERIFICADO ✅' : 'PENDENTE ⚠️'}\n`;
        message += `*DETALHES:* ${verificationResult.reason}\n`;
      }
    }
    message += `--------------------------------\n`;
    message += `_SMVM - Marketing & Estampagem Elite_`;
    
    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/244944449026?text=${encoded}`, '_blank');
  };

  const isBanner = currentItem.category === Category.LONA || currentItem.category === Category.VINIL;
  const isApparel = [Category.TSHIRT, Category.VEST, Category.CAP].includes(currentItem.category);

  return (
    <div className="min-h-screen pb-24 flex flex-col relative bg-orange-50/20 text-slate-900">
      {/* Header */}
      <header className="bg-orange-600 text-white shadow-2xl sticky top-0 z-40 border-b border-orange-700">
        <div className="max-w-5xl mx-auto px-4 py-6 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div onClick={() => setIsManager(!isManager)} className="cursor-pointer">
              <h1 className="text-3xl font-black tracking-tighter italic">SMVM <span className="text-orange-200">ELITE</span></h1>
              <p className="text-orange-100 text-[9px] uppercase tracking-[0.4em] font-black opacity-90 mt-1">Marketing & Vendas Modernas</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {isManager && (
              <div className="hidden md:flex items-center gap-2 bg-black/20 px-4 py-2 rounded-xl border border-white/10">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-ping"></span>
                <span className="text-[10px] font-black uppercase tracking-widest">Modo Gestor Ativo</span>
              </div>
            )}
            <button 
              onClick={() => basket.length > 0 && setShowSummary(true)}
              className="bg-white/20 p-3 rounded-2xl border border-white/30 hover:bg-white/30 transition-all flex items-center gap-3 shadow-lg active:scale-95"
            >
              <span className="text-lg">🛒</span> 
              <span className="font-black text-sm bg-white text-orange-600 w-7 h-7 rounded-full flex items-center justify-center shadow-md animate-pulse">{basket.length}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Notificações em Tempo Real (Apenas para Gestor) */}
      {isManager && notifications.length > 0 && (
        <div className="fixed top-28 right-4 z-50 w-80 space-y-3 pointer-events-none">
          {notifications.map((n, i) => (
            <div key={n.id + i} className="bg-slate-900 text-white p-4 rounded-2xl shadow-2xl border border-orange-500/30 animate-in slide-in-from-right duration-500 pointer-events-auto">
              <div className="flex justify-between items-start mb-2">
                <span className="text-[8px] font-black text-orange-500 uppercase tracking-widest">Nova Encomenda!</span>
                <button onClick={() => setNotifications(prev => prev.filter(x => x.id !== n.id))} className="text-white/40 hover:text-white">×</button>
              </div>
              <p className="text-xs font-bold mb-1">{n.customer}</p>
              <p className="text-sm font-black text-orange-400 mb-3">{n.total.toLocaleString()} Kz</p>
              {n.paymentProof && (
                <div className="mt-2 rounded-xl overflow-hidden border border-white/10">
                  <p className="text-[7px] font-black text-white/40 uppercase mb-1">Comprovativo:</p>
                  <img src={n.paymentProof} alt="Proof" className="w-full h-24 object-cover hover:h-auto transition-all cursor-zoom-in" onClick={(e) => {
                    const img = e.currentTarget;
                    if (img.style.height === 'auto') {
                      img.style.height = '6rem';
                    } else {
                      img.style.height = 'auto';
                    }
                  }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <main className="flex-grow max-w-5xl mx-auto w-full px-4 pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          
          <div className="lg:col-span-2 space-y-12">
            
            {/* 01: Produtos */}
            <section className="bg-white p-8 rounded-[3rem] shadow-sm border border-orange-100">
              <h2 className="text-2xl font-black text-slate-800 mb-8 flex items-center gap-4">
                <span className="w-12 h-12 rounded-[1.5rem] bg-orange-600 text-white flex items-center justify-center text-sm shadow-xl rotate-3 italic">01</span>
                Selecione o Produto
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                {Object.values(Category).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCurrentItem({ ...currentItem, category: cat })}
                    className={`group relative overflow-hidden rounded-[2.5rem] border-4 transition-all duration-500 h-60 flex flex-col items-center justify-center ${
                      currentItem.category === cat 
                      ? 'border-orange-600 ring-[15px] ring-orange-500/5' 
                      : 'border-slate-50 hover:border-orange-100'
                    }`}
                  >
                    <img src={PRODUCT_CONFIGS[cat].image} alt={cat} className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:scale-110 transition-transform duration-700" />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/30 to-transparent" />
                    <span className={`relative font-black uppercase text-xs tracking-[0.2em] ${currentItem.category === cat ? 'text-white' : 'text-orange-50/70'}`}>
                        {cat}
                    </span>
                    {currentItem.category === cat && (
                      <div className="absolute top-4 right-4 bg-orange-600 text-white p-2 rounded-full shadow-lg scale-110">
                        <IconCheck />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </section>

            {/* 02: Configurações */}
            <section className="bg-white p-8 rounded-[3rem] shadow-sm border border-orange-100">
              <h2 className="text-2xl font-black text-slate-800 mb-8 flex items-center gap-4">
                <span className="w-12 h-12 rounded-[1.5rem] bg-orange-600 text-white flex items-center justify-center text-sm shadow-xl -rotate-6 italic">02</span>
                Personalize as Opções
              </h2>
              <div className="space-y-10">
                {isApparel && (
                  <div className="space-y-4">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2 italic">Qualidade do Material</label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {Object.values(Quality).map((q) => (
                        <button
                          key={q}
                          onClick={() => setCurrentItem({ ...currentItem, quality: q })}
                          className={`py-4 px-1 rounded-2xl border-2 transition-all text-[9px] font-black uppercase tracking-tight ${
                            currentItem.quality === q ? 'border-orange-600 bg-orange-600 text-white shadow-lg scale-105' : 'border-slate-50 bg-slate-50 text-slate-400'
                          }`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="space-y-4">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2 italic">Escolha a Cor (Dispomos de todas)</label>
                    <select 
                      value={currentItem.color}
                      onChange={(e) => setCurrentItem({...currentItem, color: e.target.value})}
                      className="w-full p-6 rounded-[2rem] bg-orange-50/30 border-0 text-xs font-black uppercase text-slate-700 shadow-inner appearance-none cursor-pointer focus:ring-4 focus:ring-orange-500/10 transition-all"
                    >
                      {PRODUCT_CONFIGS[currentItem.category].colors.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="space-y-4">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2 italic">Tamanho Disponível</label>
                    <div className="flex flex-wrap gap-2">
                      {PRODUCT_CONFIGS[currentItem.category].sizes.map(s => (
                        <button
                          key={s}
                          onClick={() => setCurrentItem({...currentItem, size: s})}
                          className={`px-5 py-4 rounded-2xl font-black text-[11px] transition-all border-2 ${
                            currentItem.size === s ? 'bg-orange-600 text-white border-orange-600 shadow-lg scale-110 z-10' : 'bg-white text-slate-400 border-slate-100 hover:border-orange-200'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {isBanner && (
                   <div className="grid grid-cols-2 gap-6 bg-orange-50/50 p-8 rounded-[2.5rem] border-2 border-dashed border-orange-200">
                      <div className="space-y-2 text-center">
                        <label className="text-[9px] font-black text-orange-600 uppercase">Largura (m)</label>
                        <input type="number" step="0.1" value={currentItem.width} onChange={(e) => setCurrentItem({...currentItem, width: parseFloat(e.target.value)||0})} className="w-full bg-white p-4 rounded-2xl border-0 font-black text-center text-xl shadow-sm focus:ring-4 focus:ring-orange-500/20" />
                      </div>
                      <div className="space-y-2 text-center">
                        <label className="text-[9px] font-black text-orange-600 uppercase">Altura (m)</label>
                        <input type="number" step="0.1" value={currentItem.height} onChange={(e) => setCurrentItem({...currentItem, height: parseFloat(e.target.value)||0})} className="w-full bg-white p-4 rounded-2xl border-0 font-black text-center text-xl shadow-sm focus:ring-4 focus:ring-orange-500/20" />
                      </div>
                   </div>
                )}
              </div>
            </section>

            {/* 03: Design IA */}
            <section className="bg-white p-8 rounded-[3rem] shadow-sm border border-orange-100">
              <h2 className="text-2xl font-black text-slate-800 mb-8 flex items-center gap-4">
                <span className="w-12 h-12 rounded-[1.5rem] bg-orange-600 text-white flex items-center justify-center text-sm shadow-xl rotate-6 italic">03</span>
                Design Automático IA
              </h2>
              <div className="space-y-10">
                <div className="space-y-4">
                  <div className="flex justify-between items-center px-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Descreva a sua ideia (Frente)</label>
                    <button 
                      onClick={() => handleGeneratePreview('frente')} 
                      disabled={isGeneratingImage === 'frente' || !currentItem.frontDescription} 
                      className="text-[10px] font-black uppercase text-white bg-slate-900 px-6 py-3 rounded-full flex items-center gap-3 hover:bg-black disabled:opacity-30 transition-all shadow-xl active:scale-95"
                    >
                      <IconMagic /> {isGeneratingImage === 'frente' ? 'A Criar Mockup...' : 'Visualizar com IA'}
                    </button>
                  </div>
                  <textarea 
                    className="w-full p-8 rounded-[2.5rem] bg-orange-50/20 border-0 text-sm h-40 focus:ring-4 focus:ring-orange-500/10 transition-all resize-none shadow-inner font-medium"
                    placeholder="Ex: Quero um logotipo da SMVM no peito em cor dourado brilhante..."
                    value={currentItem.frontDescription}
                    onChange={(e) => setCurrentItem({...currentItem, frontDescription: e.target.value})}
                  />
                  {previews.frente && (
                    <div className="relative group animate-in zoom-in duration-500 mt-6">
                       <img src={previews.frente} className="w-full rounded-[3rem] shadow-2xl border-[12px] border-white ring-1 ring-orange-100" alt="IA Preview" />
                       <div className="absolute bottom-6 left-6 right-6 bg-orange-600/90 backdrop-blur-md p-4 rounded-2xl text-white text-[10px] font-black uppercase text-center shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity">
                          Sugestão gerada pela nossa Inteligência Artificial
                       </div>
                    </div>
                  )}
                  {previews.frente && (
                    <button 
                      onClick={() => {
                        const a = document.createElement('a');
                        a.href = previews.frente!;
                        a.download = `smvm-mockup-${Date.now()}.png`;
                        a.click();
                        
                        const text = encodeURIComponent(`Olá SMVM! Criei um mockup incrível com a IA para criar um/uma ${currentItem.category} e gostaria de solicitar um orçamento (a imagem vai em anexo).\n\nDetalhes:\n- Cor: ${currentItem.color}\n- Design: ${currentItem.frontDescription}`);
                        window.open(`https://wa.me/244944449026?text=${text}`, '_blank');
                      }}
                      className="mt-4 w-full bg-[#25D366] text-white px-6 py-4 rounded-[1.5rem] font-black uppercase tracking-widest text-[10px] shadow-xl hover:bg-[#1DA851] transition-all flex items-center justify-center gap-3 active:scale-95"
                    >
                      <span><svg className="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.246 2.248 3.484 5.232 3.483 8.413-.003 6.557-5.338 11.892-11.893 11.892-1.997-.001-3.951-.5-5.688-1.448l-6.308 1.654zm6.757-4.791c1.512.893 3.435 1.408 5.135 1.408 5.465 0 9.907-4.441 9.909-9.906.002-5.465-4.439-9.907-9.905-9.907-2.656 0-5.155 1.033-7.033 2.911-1.878 1.878-2.91 4.377-2.91 7.034-.001 1.751.485 3.456 1.404 4.965l-.926 3.382 3.466-.907zm11.352-5.021c-.301-.15-.178-.363-.782-.663-.604-.3-1.056-.519-1.206-.519-.15 0-.263.075-.375.225-.113.15-.438.541-.538.653-.1.113-.2.126-.501-.023-.301-.15-1.267-.467-2.413-1.486-.892-.796-1.492-1.779-1.667-2.079-.175-.3-.019-.463.131-.612.135-.133.301-.351.451-.526.15-.175.2-.3.3-.5.1-.2.05-.375-.025-.526-.075-.15-.638-1.541-.875-2.112-.231-.557-.462-.482-.638-.491-.165-.008-.354-.01-.544-.01s-.5.071-.762.355c-.263.284-1.001.979-1.001 2.39s1.025 2.776 1.168 2.969c.143.193 2.017 3.08 4.885 4.322.683.296 1.214.472 1.628.604.685.218 1.309.187 1.802.114.549-.081 1.687-.69 1.926-1.356.239-.665.239-1.235.168-1.356-.071-.121-.263-.197-.563-.347z"/></svg></span>
                      Baixar Mockup & Enviar para WhatsApp
                    </button>
                  )}
                </div>

                <div className="flex flex-col md:flex-row items-center justify-between pt-12 border-t border-slate-50 gap-8">
                  <div className="flex items-center gap-6 bg-slate-100 p-4 rounded-[2rem] shadow-inner">
                    <button onClick={() => setCurrentItem({...currentItem, quantity: Math.max(1, currentItem.quantity - 1)})} className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center font-black text-2xl text-orange-600 shadow-sm active:scale-90 transition-transform">-</button>
                    <span className="text-3xl font-black px-8 text-slate-800">{currentItem.quantity}</span>
                    <button onClick={() => setCurrentItem({...currentItem, quantity: currentItem.quantity + 1})} className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center font-black text-2xl text-orange-600 shadow-sm active:scale-90 transition-transform">+</button>
                  </div>
                  <button 
                    onClick={addToBasket} 
                    className="w-full md:w-auto bg-orange-600 text-white px-16 py-7 rounded-[2.5rem] font-black text-sm uppercase tracking-widest shadow-[0_20px_50px_rgba(249,115,22,0.3)] hover:bg-orange-700 transition-all active:scale-95 flex items-center gap-4"
                  >
                    🛒 Adicionar ao Pedido
                  </button>
                </div>
              </div>
            </section>

          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-28 space-y-10">
              
              {/* Carrinho */}
              <div className="bg-white rounded-[3.5rem] shadow-2xl border border-orange-50 overflow-hidden group">
                <div className="bg-slate-900 p-8 text-white relative">
                  <div className="absolute top-0 right-0 p-8 opacity-10 scale-150 rotate-12">🛒</div>
                  <h3 className="font-black text-xs uppercase tracking-[0.3em] flex items-center justify-between relative z-10">
                    Sua Cesta
                    <span className="bg-orange-600 text-[10px] px-3 py-1 rounded-full animate-pulse">{basket.length} ITENS</span>
                  </h3>
                </div>
                <div className="p-8 space-y-5 max-h-[500px] overflow-y-auto custom-scrollbar bg-orange-50/10">
                  {basket.length === 0 ? (
                    <div className="text-center py-20 opacity-20 grayscale">
                      <p className="text-xs font-black uppercase tracking-[0.4em]">Cesta Vazia</p>
                    </div>
                  ) : (
                    basket.map((item) => (
                      <div key={item.id} className="bg-white p-6 rounded-[2rem] shadow-sm flex justify-between items-center border border-slate-50 hover:border-orange-200 transition-all group/item">
                        <div>
                          <p className="font-black text-xs text-slate-800 uppercase tracking-tighter mb-1">{item.category}</p>
                          <p className="text-[9px] text-slate-400 uppercase font-bold tracking-widest">{item.quantity}x • {item.size} • {item.quality}</p>
                        </div>
                        <div className="text-right flex flex-col items-end gap-2">
                          <p className="font-black text-xs text-orange-600 tracking-tighter">{item.totalPrice.toLocaleString()} Kz</p>
                          <button onClick={() => removeFromBasket(item.id)} className="text-red-200 hover:text-red-500 transition-colors p-1 group-hover/item:scale-110"><IconTrash /></button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="bg-white p-10 border-t border-slate-50 space-y-8 shadow-inner">
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Subtotal</span>
                    <span className="text-3xl font-black text-slate-900 tracking-tighter italic">{totalProductsPrice.toLocaleString()} Kz</span>
                  </div>
                  <button 
                    disabled={basket.length === 0}
                    onClick={() => setShowSummary(true)}
                    className="w-full bg-slate-900 text-white font-black py-6 rounded-[2rem] shadow-2xl disabled:opacity-10 disabled:grayscale uppercase text-[11px] tracking-[0.3em] hover:bg-black transition-all active:scale-95 ring-8 ring-slate-900/5"
                  >
                    Finalizar Compra
                  </button>
                </div>
              </div>

              {/* Consultor IA */}
              <div className="bg-gradient-to-br from-orange-600 to-orange-500 text-white p-8 rounded-[3.5rem] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-3xl opacity-50" />
                <div className="flex items-center gap-5 mb-6 relative z-10">
                  <span className="text-3xl bg-white/20 w-14 h-14 flex items-center justify-center rounded-3xl shadow-lg ring-1 ring-white/30">✨</span>
                  <div>
                    <h4 className="font-black text-sm uppercase tracking-tight">Gerente IA SMVM</h4>
                    <p className="text-[9px] font-bold text-orange-100 uppercase tracking-widest opacity-60">Consultoria em tempo real</p>
                  </div>
                </div>
                <div className="min-h-[70px] relative z-10">
                  {aiTip ? (
                    <p className="text-[11px] leading-relaxed text-orange-50 font-medium italic animate-in fade-in slide-in-from-bottom-2">"{aiTip}"</p>
                  ) : (
                    <p className="text-[10px] text-orange-100 font-medium italic opacity-50">Adicione um item e solicite uma análise profissional automática...</p>
                  )}
                </div>
                <button 
                  onClick={handleAskAi} 
                  disabled={isLoadingAi || basket.length === 0} 
                  className="mt-8 w-full bg-white text-orange-600 py-5 rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.3em] shadow-xl transition-all active:scale-95 disabled:opacity-30 disabled:scale-100"
                >
                  {isLoadingAi ? 'A Analisar...' : 'Pedir Opinião IA'}
                </button>
              </div>

            </div>
          </div>
        </div>
      </main>

      {/* WhatsApp Floating */}
      <div className="fixed bottom-10 right-10 z-50 flex flex-col items-end gap-5 group">
        <div className="bg-slate-900 text-white px-8 py-5 rounded-[2.5rem] shadow-2xl border border-white/10 opacity-0 group-hover:opacity-100 translate-y-6 group-hover:translate-y-0 transition-all duration-500 pointer-events-none mb-3">
          <p className="text-[9px] font-black text-orange-500 uppercase mb-1 tracking-[0.3em]">Suporte SMVM On-line</p>
          <p className="text-sm font-bold tracking-tight">Fale agora com o gerente de produção</p>
        </div>
        <a 
          href="https://wa.me/244944449026" 
          target="_blank" 
          rel="noopener noreferrer"
          className="bg-green-500 text-white p-7 rounded-[2.5rem] shadow-[0_20px_50px_rgba(34,197,94,0.4)] hover:scale-110 active:scale-90 transition-all ring-[15px] ring-green-500/10 flex items-center justify-center hover:rotate-12"
        >
          <IconWhatsapp />
        </a>
      </div>

      {/* Modal: Identificação e Frete */}
      {showSummary && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/95 backdrop-blur-2xl overflow-y-auto">
          <div className="bg-white rounded-[4rem] w-full max-w-xl my-12 overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.5)] animate-in zoom-in-95 duration-500 border border-orange-100">
            <div className="bg-orange-600 p-14 text-white text-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white/10 to-transparent opacity-50" />
                <h2 className="text-3xl font-black uppercase tracking-tighter italic leading-none">Finalizar Pagamento</h2>
                <p className="text-orange-100 text-[10px] mt-4 font-black uppercase tracking-[0.3em] opacity-80">Preencha os dados e anexe o comprovativo</p>
            </div>
            
            <div className="p-12 space-y-10 max-h-[60vh] overflow-y-auto custom-scrollbar">
              {/* Form de Identificação */}
              <div className="space-y-6">
                <div className="space-y-3">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-4 italic flex justify-between">
                    Nome do Cliente <span className="text-orange-500 font-black">* Obrigatório</span>
                  </label>
                  <input 
                    type="text" placeholder="Seu nome completo..."
                    value={customerInfo.name}
                    onChange={(e) => setCustomerInfo({...customerInfo, name: e.target.value})}
                    className={`w-full px-8 py-6 rounded-[2rem] bg-orange-50/20 border-2 focus:ring-4 focus:ring-orange-500/10 font-black text-sm shadow-inner transition-all ${!customerInfo.name.trim() ? 'border-orange-200' : 'border-transparent'}`}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-3">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-4 italic flex justify-between">
                          Telemóvel <span className="text-orange-500 font-black">* Obrigatório</span>
                        </label>
                        <input 
                            type="tel" placeholder="+244..."
                            value={customerInfo.phone}
                            onChange={(e) => setCustomerInfo({...customerInfo, phone: e.target.value})}
                            className={`w-full px-8 py-6 rounded-[2rem] bg-orange-50/20 border-2 focus:ring-4 focus:ring-orange-500/10 font-black text-sm shadow-inner transition-all ${!customerInfo.phone.trim() ? 'border-orange-200' : 'border-transparent'}`}
                        />
                    </div>
                    <div className="space-y-3">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-4 italic flex justify-between">
                          Morada <span className="text-orange-500 font-black">* Obrigatório</span>
                        </label>
                        <input 
                            type="text" placeholder="Bairro, Rua, Casa..."
                            value={customerInfo.address}
                            onChange={(e) => setCustomerInfo({...customerInfo, address: e.target.value})}
                            className={`w-full px-8 py-6 rounded-[2rem] bg-orange-50/20 border-2 focus:ring-4 focus:ring-orange-500/10 font-black text-sm shadow-inner transition-all ${!customerInfo.address.trim() ? 'border-orange-200' : 'border-transparent'}`}
                        />
                    </div>
                </div>
              </div>

              {/* Método de Pagamento */}
              <div className="space-y-5">
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-4 italic">Escolha o Método de Pagamento</label>
                <div className="grid grid-cols-2 gap-4">
                  {Object.values(PaymentMethod).map((method) => (
                    <button
                      key={method}
                      onClick={() => setPaymentMethod(method)}
                      className={`p-6 rounded-[2rem] border-2 text-center transition-all flex flex-col items-center justify-center gap-2 ${
                        paymentMethod === method 
                        ? 'border-orange-600 bg-orange-600 text-white shadow-xl scale-105' 
                        : 'border-slate-50 bg-slate-50 text-slate-400 hover:border-orange-200'
                      }`}
                    >
                      <span className="text-xl">{method === PaymentMethod.MC_EXPRESS ? '📲' : '🏦'}</span>
                      <p className="font-black text-[10px] uppercase tracking-tighter leading-none">{method}</p>
                    </button>
                  ))}
                </div>
                
                {paymentMethod === PaymentMethod.MC_EXPRESS && (
                  <div className="space-y-3">
                    <p className="text-[9px] text-orange-600 font-black uppercase text-center animate-bounce">⚠️ Clique abaixo para pagar {finalTotalPrice.toLocaleString()} Kz</p>
                    <button 
                      onClick={openExpressApp}
                      className={`w-full py-5 rounded-[1.5rem] text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-3 shadow-xl transition-all active:scale-95 ${hasOpenedExpress ? 'bg-green-600 text-white' : 'bg-slate-900 text-white hover:bg-black'}`}
                    >
                      <span>{hasOpenedExpress ? '✅' : '📲'}</span> {hasOpenedExpress ? 'Express Aberto' : 'Abrir Multicaixa Express'}
                    </button>
                  </div>
                )}
              </div>

              {/* Seleção de Frete */}
              <div className="space-y-5">
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-4 italic">Bairro / Zona de Entrega (Frete)</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {SHIPPING_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => handleNeighborhoodChange(opt.label)}
                      className={`p-6 rounded-[2rem] border-2 text-left transition-all flex flex-col justify-center ${
                        customerInfo.neighborhood === opt.label 
                        ? 'border-orange-600 bg-orange-600 text-white shadow-xl scale-105' 
                        : 'border-slate-50 bg-slate-50 text-slate-400 hover:border-orange-200'
                      }`}
                    >
                      <p className="font-black text-[11px] uppercase tracking-tighter leading-none mb-1">{opt.label}</p>
                      <p className={`text-[10px] font-bold ${customerInfo.neighborhood === opt.label ? 'text-orange-100' : 'text-slate-300'}`}>
                        {opt.isNegotiable ? `Mínimo ${opt.price.toLocaleString()} Kz` : `${opt.price.toLocaleString()} Kz`}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Resumo Final de Valores */}
              <div className="bg-slate-900 text-white p-10 rounded-[3rem] space-y-5 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-10 opacity-5 scale-[2] rotate-12">💰</div>
                <div className="flex justify-between text-[10px] opacity-40 font-black uppercase tracking-[0.3em]">
                  <span>Subtotal Encomenda</span>
                  <span>{totalProductsPrice.toLocaleString()} Kz</span>
                </div>
                <div className="flex justify-between text-[10px] opacity-40 font-black uppercase tracking-[0.3em]">
                  <span>Taxa de Entrega</span>
                  <span>{customerInfo.shippingCost.toLocaleString()} Kz</span>
                </div>
                <div className="pt-6 border-t border-white/10 flex justify-between items-end relative z-10">
                  <span className="text-[11px] font-black uppercase tracking-[0.4em] text-orange-500">Total a Pagar</span>
                  <span className="text-4xl font-black tracking-tighter text-white italic">{finalTotalPrice.toLocaleString()} Kz</span>
                </div>
              </div>

              {/* Dados de Pagamento (No Modal) */}
              <div className="bg-orange-50 p-8 rounded-[2.5rem] border-2 border-orange-100 space-y-6">
                <div className="flex items-center gap-4 mb-2">
                  <span className="text-2xl">🏦</span>
                  <h4 className="font-black text-xs uppercase tracking-[0.2em] text-slate-700">Dados para Transferência</h4>
                </div>
                <div className="space-y-4">
                  <div className="bg-white p-4 rounded-2xl shadow-sm">
                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">IBAN ({CONTACT_INFO.BANK_NAME})</p>
                    <div className="flex justify-between items-center">
                      <p className="text-xs font-black text-slate-800 select-all">{CONTACT_INFO.IBAN}</p>
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(CONTACT_INFO.IBAN);
                          alert("IBAN copiado!");
                        }}
                        className="text-[9px] font-black text-orange-600 uppercase"
                      >
                        Copiar
                      </button>
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-2xl shadow-sm">
                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Titular</p>
                    <p className="text-xs font-black text-slate-800">{CONTACT_INFO.HOLDER_NAME}</p>
                  </div>
                </div>
              </div>

              {/* Upload de Comprovante (No Modal) */}
              <div className={`bg-white p-8 rounded-[2.5rem] border-2 border-dashed text-center space-y-4 transition-all ${paymentMethod === PaymentMethod.MC_EXPRESS && !hasOpenedExpress ? 'opacity-30 grayscale pointer-events-none' : 'opacity-100 border-slate-200'}`}>
                <h4 className="font-black text-[10px] uppercase tracking-[0.2em] text-slate-400">Anexar Comprovativo</h4>
                {paymentMethod === PaymentMethod.MC_EXPRESS && !hasOpenedExpress && (
                  <p className="text-[9px] font-black text-orange-600 uppercase">⚠️ Abra o Express primeiro</p>
                )}
                {isVerifying ? (
                  <div className="py-10 flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-orange-600 border-t-transparent rounded-full animate-spin" />
                    <p className="text-[10px] font-black text-orange-600 uppercase animate-pulse">IA Verificando Autenticidade...</p>
                  </div>
                ) : paymentProof ? (
                  <div className="space-y-4">
                    <div className="relative">
                      <img src={paymentProof} alt="Comprovante" className={`w-full h-32 object-cover rounded-2xl border-4 ${verificationResult?.isValid ? 'border-green-500' : verificationResult?.isFraudulent ? 'border-red-500' : 'border-orange-100'}`} />
                      <button onClick={() => { setPaymentProof(null); setVerificationResult(null); }} className="absolute -top-2 -right-2 bg-red-500 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs shadow-lg">×</button>
                    </div>
                    {verificationResult && (
                      <div className={`p-4 rounded-2xl text-left space-y-2 ${verificationResult.isValid ? 'bg-green-50' : 'bg-red-50'}`}>
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{verificationResult.isValid ? '✅' : '⚠️'}</span>
                          <p className={`text-[10px] font-black uppercase ${verificationResult.isValid ? 'text-green-700' : 'text-red-700'}`}>
                            {verificationResult.isValid ? 'Comprovativo Verificado' : 'Verificação Falhou'}
                          </p>
                        </div>
                        <p className="text-[9px] font-bold text-slate-600 italic">"{verificationResult.reason}"</p>
                        {!verificationResult.isValid && (
                          <button 
                            onClick={() => { setPaymentProof(null); setVerificationResult(null); }}
                            className="w-full mt-2 bg-red-100 text-red-600 py-2 rounded-xl text-[8px] font-black uppercase tracking-widest hover:bg-red-200 transition-colors"
                          >
                            Tentar com outra foto
                          </button>
                        )}
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-black/5">
                          <div>
                            <p className="text-[7px] font-black text-slate-400 uppercase">Valor Lido</p>
                            <p className="text-[10px] font-black text-slate-800">{verificationResult.detectedValue.toLocaleString()} Kz</p>
                          </div>
                          <div>
                            <p className="text-[7px] font-black text-slate-400 uppercase">Confiança IA</p>
                            <p className="text-[10px] font-black text-slate-800">{verificationResult.confidence}%</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-[9px] text-slate-400 italic">Anexe a foto do comprovativo para validar o pedido.</p>
                    <label className="inline-block bg-slate-100 hover:bg-slate-200 px-6 py-3 rounded-xl cursor-pointer transition-colors">
                      <span className="text-[10px] font-black uppercase text-slate-600">Escolher Foto</span>
                      <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                    </label>
                  </div>
                )}
              </div>
            </div>

            <div className="p-12 bg-slate-50 flex flex-col gap-5 border-t border-slate-100">
              <button 
                onClick={handleConfirmOrder} 
                disabled={!paymentProof || isVerifying || (verificationResult !== null && !verificationResult.isValid) || (paymentMethod === PaymentMethod.MC_EXPRESS && !hasOpenedExpress)}
                className={`w-full font-black py-7 rounded-[2.5rem] flex items-center justify-center gap-5 uppercase tracking-[0.3em] text-[11px] transition-all active:scale-95 ${(!paymentProof || isVerifying || (verificationResult !== null && !verificationResult.isValid) || (paymentMethod === PaymentMethod.MC_EXPRESS && !hasOpenedExpress)) ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-orange-600 text-white shadow-[0_20px_50px_rgba(249,115,22,0.3)] hover:bg-orange-700'}`}
              >
                <IconCheck /> {
                  isVerifying ? 'Verificando...' : 
                  (!paymentProof) ? 'Anexe o Comprovativo' : 
                  (verificationResult !== null && !verificationResult.isValid) ? 'Comprovativo Inválido' :
                  'Finalizar e Pagar'
                }
              </button>
              <button onClick={() => setShowSummary(false)} className="w-full text-slate-400 text-[10px] font-black uppercase tracking-[0.4em] py-2 hover:text-slate-600 transition-colors">Voltar para Editar</button>
            </div>
          </div>
        </div>
      )}

      {/* COMPROVATIVO FINAL (SUCESSO) */}
      {orderReceipt && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900 backdrop-blur-[50px] overflow-y-auto">
          <div className="bg-white rounded-[5rem] w-full max-w-lg my-10 overflow-hidden shadow-[0_0_150px_rgba(0,0,0,0.8)] animate-in fade-in zoom-in duration-700 border border-orange-100">
            <div className="bg-green-600 p-20 text-white text-center relative overflow-hidden">
               <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white/20 to-transparent" />
               <div className="relative z-10 flex flex-col items-center">
                  <div className="w-28 h-28 bg-white/20 rounded-[2.5rem] flex items-center justify-center mb-10 shadow-2xl animate-bounce ring-[15px] ring-white/10">
                    <IconCheck />
                  </div>
                  <h2 className="text-4xl font-black uppercase tracking-tighter italic leading-none">Elite Confirmada!</h2>
                  <p className="text-green-100 text-[10px] mt-4 font-black uppercase tracking-[0.4em] opacity-80">Sua encomenda está no sistema</p>
               </div>
            </div>

            <div className="p-14 space-y-12 bg-slate-50/50">
               <div className="bg-white p-12 rounded-[4rem] shadow-2xl border border-slate-100 space-y-10 relative">
                  <div className="absolute top-12 right-12 text-[8px] font-black text-slate-200 uppercase tracking-[0.5em] rotate-90 origin-right">SMVM ORIGINAL ELITE</div>
                  
                  <div className="flex justify-between items-start border-b border-slate-50 pb-8">
                     <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 italic">Pedido nº</p>
                        <p className="text-3xl font-black text-slate-900 tracking-tighter select-all italic">{orderReceipt.id}</p>
                     </div>
                     <div className="text-right">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 italic">Data Emissão</p>
                        <p className="text-[12px] font-bold text-slate-600 tracking-tighter">{orderReceipt.date}</p>
                     </div>
                  </div>

                  <div className="space-y-4">
                     <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 italic">Identificação Cliente</p>
                     <p className="text-xl font-black text-slate-900 leading-tight uppercase tracking-tighter">{orderReceipt.customer.name}</p>
                     <p className="text-xs font-bold text-slate-500 flex items-center gap-2">📞 {orderReceipt.customer.phone}</p>
                     <p className="text-xs font-bold text-slate-500 flex items-center gap-2">📍 {orderReceipt.customer.neighborhood}, {orderReceipt.customer.address}</p>
                     <p className="text-xs font-bold text-slate-500 flex items-center gap-2">💳 {orderReceipt.paymentMethod}</p>
                  </div>

                  <div className="pt-10 border-t border-slate-100 flex justify-between items-end">
                     <div>
                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1 italic">Investimento Total</p>
                        <p className="text-[9px] font-bold text-slate-300 uppercase italic">Incluindo taxa de entrega</p>
                     </div>
                     <p className="text-5xl font-black text-orange-600 tracking-tighter italic">{orderReceipt.total.toLocaleString()} Kz</p>
                  </div>
               </div>

               <div className="flex flex-col gap-5">
                  {orderReceipt.paymentProof && (
                    <button 
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = orderReceipt.paymentProof!;
                        link.download = `comprovativo-${orderReceipt.id}.png`;
                        link.click();
                      }}
                      className="w-full bg-orange-100 text-orange-600 font-black py-4 rounded-[2rem] flex items-center justify-center gap-3 hover:bg-orange-200 transition-all text-[10px] uppercase tracking-widest"
                    >
                      📥 Baixar Comprovativo
                    </button>
                  )}
                  <button 
                    onClick={sendToWhatsApp}
                    className="w-full bg-slate-900 text-white font-black py-8 rounded-[3rem] shadow-[0_30px_60px_rgba(0,0,0,0.3)] flex items-center justify-center gap-5 hover:bg-black transition-all active:scale-95 text-xs uppercase tracking-[0.4em] ring-[18px] ring-slate-900/5 group"
                  >
                    <IconWhatsapp /> <span className="group-hover:translate-x-1 transition-transform">Enviar para WhatsApp</span>
                  </button>
                  <p className="text-[10px] text-slate-400 text-center font-bold uppercase tracking-[0.2em] px-12 leading-relaxed italic opacity-60">
                    Clique acima para enviar todos os dados, ID e morada automaticamente para o gerente SMVM.
                  </p>
                  
                  <button 
                    onClick={() => {
                      setOrderReceipt(null);
                      setBasket([]);
                      setPaymentProof(null);
                      setVerificationResult(null);
                      setHasOpenedExpress(false);
                      setCustomerInfo({
                        name: '',
                        phone: '',
                        address: '',
                        neighborhood: SHIPPING_OPTIONS[0].label,
                        shippingCost: SHIPPING_OPTIONS[0].price
                      });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="mt-10 text-[11px] font-black uppercase text-orange-500 hover:text-orange-700 tracking-[0.5em] transition-all hover:scale-105"
                  >
                    Fazer Novo Pedido Elite
                  </button>
               </div>
            </div>
          </div>
        </div>
      )}

      {/* Opção de Enviar Comprovante Separadamente */}
      {!orderReceipt && !showSummary && basket.length === 0 && (
        <div className="max-w-5xl mx-auto w-full px-4 mt-10 mb-20">
          <div className="bg-white/50 backdrop-blur-xl p-10 rounded-[3rem] border-2 border-dashed border-orange-200 text-center space-y-6">
            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tighter italic">Já fez uma encomenda e quer enviar o comprovativo?</h3>
            <p className="text-xs text-slate-500 font-medium">Se fechou o app antes de enviar ou quer atualizar o pagamento, clique abaixo.</p>
            <button 
              onClick={() => {
                const message = encodeURIComponent("Olá SMVM! Gostaria de enviar um comprovativo de uma encomenda que já realizei.");
                window.open(`https://wa.me/244944449026?text=${message}`, '_blank');
              }}
              className="bg-orange-600 text-white px-10 py-5 rounded-[1.5rem] font-black uppercase text-[10px] tracking-widest shadow-xl hover:bg-orange-700 transition-all active:scale-95 flex items-center justify-center gap-3 mx-auto"
            >
              <span>📸</span> Enviar Comprovativo pelo WhatsApp
            </button>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-auto py-24 bg-slate-900 text-center px-10 border-t border-slate-800 relative z-10">
        <div className="max-w-4xl mx-auto space-y-12">
            <h4 className="text-white text-5xl font-black italic tracking-tighter opacity-10 uppercase select-none">SMVM ELITE BRANDING</h4>
            <div className="flex justify-center gap-10 opacity-30 hover:opacity-50 transition-opacity grayscale">
                <div className="w-16 h-16 rounded-[2rem] bg-slate-700 shadow-inner" />
                <div className="w-16 h-16 rounded-[2rem] bg-slate-700 shadow-inner" />
                <div className="w-16 h-16 rounded-[2rem] bg-slate-700 shadow-inner" />
            </div>
            <div className="space-y-4">
              <p className="text-slate-600 text-[11px] font-black uppercase tracking-[0.7em]">Luanda • Cuito • Huambo • Angola</p>
              <p className="text-slate-800 text-[9px] font-bold tracking-[0.4em] opacity-40 uppercase italic">Serviço de Marketing e Vendas Modernas Lda • 2024</p>
            </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
