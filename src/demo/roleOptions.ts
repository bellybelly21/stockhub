import { ShieldCheck, ShoppingBag, Warehouse } from 'lucide-react';
import type { Role } from '../types/user';

export const ROLE_OPTIONS: { role: Role; hint: string; icon: React.ElementType }[] = [
  { role: 'ADMIN', hint: 'Acceso completo + Dashboard', icon: ShieldCheck },
  { role: 'VENDEDOR', hint: 'Punto de venta (POS)', icon: ShoppingBag },
  { role: 'BODEGUERO', hint: 'Inventario, entradas y traspasos', icon: Warehouse },
];
