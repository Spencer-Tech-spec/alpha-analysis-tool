export interface AppUser {
  id: string;
  name: string | null;
  email: string;
  status: 'pending_payment' | 'active' | 'suspended';
}
