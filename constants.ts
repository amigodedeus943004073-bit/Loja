
import { Category, Quality, PriceInfo, ProductConfig, ShippingOption } from './types';

export const PRICING_LIST: PriceInfo[] = [
  { category: Category.TSHIRT, quality: Quality.ZARA, adult: 2500, child: 2300 },
  { category: Category.TSHIRT, quality: Quality.BUK_NOVA, adult: 2800, child: 2500 },
  { category: Category.TSHIRT, quality: Quality.BUK_MAX, adult: 3000, child: 2700 },
  { category: Category.TSHIRT, quality: Quality.ALL, adult: 8300, child: 7500 },
  { category: Category.VEST, quality: Quality.ZARA, adult: 3500, child: 3000 },
  { category: Category.CAP, quality: Quality.ZARA, adult: 1500, child: 1200 },
  { category: Category.LONA, quality: Quality.ZARA, adult: 0, child: 0, perSqm: 7000 },
  { category: Category.VINIL, quality: Quality.ZARA, adult: 0, child: 0, perSqm: 8000 },
  { category: Category.BOOKS, quality: Quality.ZARA, adult: 5000, child: 4000 }
];

export const SHIPPING_OPTIONS: ShippingOption[] = [
  { label: 'Bairro Piloto', price: 300 },
  { label: 'Cidade', price: 500 },
  { label: 'Azul 2', price: 600 },
  { label: 'Cawe', price: 1000 },
  { label: 'Fora do Cuito (Negociação)', price: 2000, isNegotiable: true }
];

export const PRODUCT_CONFIGS: Record<Category, ProductConfig> = {
  [Category.TSHIRT]: {
    sizes: ['S', 'M', 'L', 'XL', 'XXL', '2 anos', '4 anos', '6 anos', '8 anos', '10 anos', '12 anos'],
    colors: ['Branco', 'Preto', 'Azul Marinho', 'Cinza', 'Vermelho', 'Verde', 'Laranja', 'Amarelo', 'Rosa', 'Roxo', 'Turquesa'],
    image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&q=80'
  },
  [Category.VEST]: {
    sizes: ['S', 'M', 'L', 'XL', 'XXL', 'Único'],
    colors: ['Amarelo Fluorescente', 'Laranja Fluorescente', 'Azul', 'Preto', 'Verde'],
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/Gilet_de_haute_visibilit%C3%A9.jpg/800px-Gilet_de_haute_visibilit%C3%A9.jpg'
  },
  [Category.CAP]: {
    sizes: ['Único', 'Criança'],
    colors: ['Preto', 'Branco', 'Azul', 'Vermelho', 'Rosa', 'Verde', 'Amarelo', 'Laranja'],
    image: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=800&q=80'
  },
  [Category.LONA]: {
    sizes: ['Personalizado'],
    colors: ['Impressão Colorida'],
    image: 'https://images.unsplash.com/photo-1541746972996-4e0b0f43e02a?w=800&q=80'
  },
  [Category.VINIL]: {
    sizes: ['Personalizado'],
    colors: ['Branco', 'Preto', 'Transparente', 'Dourado', 'Prateado', 'Vermelho'],
    image: 'https://images.unsplash.com/photo-1626785774573-4b799315345d?w=800&q=80'
  },
  [Category.BOOKS]: {
    sizes: ['A4', 'A5', 'Personalizado'],
    colors: ['Capa Dura', 'Capa Mole'],
    image: 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?w=800&q=80'
  }
};

export const CONTACT_INFO = {
  MC_EXPRESS_PHONE: '943004073',
  IBAN: 'AO06.0040.0000.1234.5678.9012.3',
  BANK_NAME: 'Banco Angolano de Investimentos (BAI)',
  HOLDER_NAME: 'Serviço de Estampagem SMVM'
};
