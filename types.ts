
export enum Category {
  TSHIRT = 'Tsherts',
  VEST = 'Coletes',
  CAP = 'Bonés',
  LONA = 'Lonas',
  VINIL = 'Vinil',
  BOOKS = 'Livros'
}

export enum Quality {
  ZARA = 'Zara',
  BUK_NOVA = 'Buk Nova',
  BUK_MAX = 'Buk Max',
  ALL = 'Todas as Qualidades'
}

export enum AgeGroup {
  ADULT = 'Adulto',
  CHILD = 'Criança'
}

export enum PaymentMethod {
  MC_EXPRESS = 'Multicaixa Express',
  IBAN = 'Transferência IBAN'
}

export interface CustomerInfo {
  name: string;
  phone: string;
  address: string;
  neighborhood: string;
  shippingCost: number;
}

export interface OrderItem {
  id: string;
  category: Category;
  quality: Quality;
  ageGroup: AgeGroup;
  size: string;
  color: string;
  frontDescription: string;
  backDescription: string;
  quantity: number;
  width?: number;
  height?: number;
  unitPrice: number;
  totalPrice: number;
}

export interface OrderReceipt {
  id: string;
  date: string;
  items: OrderItem[];
  customer: CustomerInfo;
  subtotal: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentProof?: string; // Base64 string of the image
}

export interface ProductConfig {
  sizes: string[];
  colors: string[];
  image: string;
}

export interface ShippingOption {
  label: string;
  price: number;
  isNegotiable?: boolean;
}

export interface PriceInfo {
  category: Category;
  quality: Quality;
  adult: number;
  child: number;
  perSqm?: number;
}
