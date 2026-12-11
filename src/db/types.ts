export type Role = 'Admin' | 'Doctor' | 'User';
export type Gender = 'Nam' | 'Nữ';

export interface Account {
  id: number;
  userName: string;
  passWord: string;
  phone: string;
  fullName: string;
  gender: Gender;
  role: Role;
  img: string | null;
}

export interface Doctor {
  id: number;
  userId: number;
  birthday: string;
  serviceId: number;
  roomId: number;
  description: string;
  timeWorkId: number;
}

export interface Room {
  id: number;
  name: string;
  location: string;
}

export interface Category {
  id: number;
  name: string;
}

export interface Service {
  id: number;
  name: string;
  price: number;
  categoryId: number;
  img: string | null;
}

/** Hồ sơ bệnh án */
export interface MedicalFile {
  id: number;
  userId: number;
  birthday: string;
  cccd: string;
  country: string;
  bhyt: 'Có' | 'Không';
  job: string;
  email: string;
  address: string;
}

/** Ca làm việc */
export interface TimeWork {
  id: number;
  session: string;
}

/** Giờ khám trong ca */
export interface TimeWorkDetail {
  id: number;
  timeWorkId: number;
  time: string;
}

/** Đơn đặt lịch (một lần xác nhận, gồm nhiều lượt khám) */
export interface Order {
  id: number;
  fileId: number;
  orderDate: string; // yyyy-mm-dd
  orderTime: string; // HH:mm
}

/** Một lượt khám với bác sĩ */
export interface OrderDoctor {
  id: number;
  fileId: number;
  doctorId: number;
  startDate: string; // yyyy-mm-dd
  startTime: string; // e.g. 7:00-8:00
  total: number;
}

export interface OrderDetail {
  orderId: number;
  orderDoctorId: number;
}

/** Lượt khám đang chờ xác nhận (giỏ đặt lịch) */
export interface CartItem {
  key: string;
  doctorId: number;
  startDate: string;
  startTime: string;
  total: number;
}

export interface DbState {
  version: number;
  accounts: Account[];
  doctors: Doctor[];
  rooms: Room[];
  categories: Category[];
  services: Service[];
  files: MedicalFile[];
  timeWorks: TimeWork[];
  timeWorkDetails: TimeWorkDetail[];
  orders: Order[];
  orderDoctors: OrderDoctor[];
  orderDetails: OrderDetail[];
  /** Last issued id per table (AUTOINCREMENT semantics: ids are never reused). */
  seq: Record<string, number>;
  sessionUserId: number | null;
  cart: CartItem[];
}

export type TableName = {
  [K in keyof DbState]: DbState[K] extends { id: number }[] ? K : never;
}[keyof DbState];
