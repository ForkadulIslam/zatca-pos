import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { Cashier } from './auth.types.js';
import type { LoginDto } from './dto/login.dto.js';

interface CashierAccount {
  pin: string;
  password: string;
  cashier: Cashier;
}

const DEMO_PASSWORD = '123456';

/**
 * Demo staff directory. Replace with a database-backed user table when
 * the authentication phase lands (issued tokens, hashed passwords).
 */
const ACCOUNTS: CashierAccount[] = [
  {
    pin: '1234',
    password: DEMO_PASSWORD,
    cashier: {
      id: 'csh-01',
      name_en: 'Ahmed Al-Otaibi',
      name_ar: 'أحمد العتيبي',
      email: 'cashier@bakala.sa',
      role: 'cashier',
      branch_name_en: 'Sulaimaniyah Branch',
      branch_name_ar: 'فرع السليمانية',
      register_no: 'REG-01',
    },
  },
  {
    pin: '9999',
    password: DEMO_PASSWORD,
    cashier: {
      id: 'mgr-01',
      name_en: 'Sultan Al-Ghamdi (Manager)',
      name_ar: 'سلطان الغامدي (مشرف)',
      email: 'manager@bakala.sa',
      role: 'manager',
      branch_name_en: 'Sulaimaniyah Branch',
      branch_name_ar: 'فرع السليمانية',
      register_no: 'REG-01',
    },
  },
];

@Injectable()
export class AuthService {
  login({ pin, email, password }: LoginDto): Cashier {
    const account = pin
      ? ACCOUNTS.find((candidate) => candidate.pin === pin)
      : ACCOUNTS.find((candidate) => candidate.cashier.email.toLowerCase() === email?.toLowerCase());

    if (!account || (!pin && account.password !== password)) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return account.cashier;
  }

  findByIdOrFail(id: string): Cashier {
    const account = ACCOUNTS.find((candidate) => candidate.cashier.id === id);
    if (!account) {
      throw new NotFoundException(`Cashier ${id} was not found`);
    }
    return account.cashier;
  }
}
