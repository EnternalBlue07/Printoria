import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const WhatsAppFloatingButton: React.FC = () => {
  const { settings, navigate, showToast } = useApp();
  const digits = (settings?.whatsapp_number || '').replace(/\D/g, '');

  const handleClick = () => {
    if (digits) {
      window.open(
        `https://wa.me/${digits}?text=${encodeURIComponent(
          'Hello PRINTORA Studio! I would like to discuss a 3D print.'
        )}`,
        '_blank',
        'noopener,noreferrer'
      );
    } else {
      showToast('Studio WhatsApp is not yet set in Owner Settings—directing to Studio Enquiry.', 'info');
      navigate('contact');
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="group fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full border border-[#FF7138]/50 bg-[#191B20]/95 px-4 py-3 text-xs font-semibold text-[#F6F5F2] shadow-2xl backdrop-blur transition hover:scale-105 hover:border-[#FF7138] hover:bg-[#FF7138] hover:text-[#101114]"
      title={digits ? `WhatsApp ${settings?.whatsapp_number}` : 'Studio Enquiry'}
    >
      <MessageCircle className="h-4 w-4 text-[#FF7138] group-hover:text-[#101114]" />
      <span className="hidden sm:inline">{digits ? 'WhatsApp Studio' : 'Studio Enquiry'}</span>
    </button>
  );
};
