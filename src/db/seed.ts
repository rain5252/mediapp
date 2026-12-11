import type { DbState } from './types';

export const DB_VERSION = 1;

/** Dữ liệu khởi tạo: một phòng khám mẫu để dùng thử và trình diễn. */
export function createSeed(): DbState {
  const db: DbState = {
    version: DB_VERSION,
    accounts: [
      { id: 3, userName: 'Admin', passWord: 'Admin', phone: '012313', fullName: 'My Admin', gender: 'Nam', role: 'Admin', img: null },
      { id: 1000, userName: 'DrVinh', passWord: 'Doctor', phone: '012313', fullName: 'Bác sĩ Vinh', gender: 'Nam', role: 'Doctor', img: null },
      { id: 1001, userName: 'DrMinh', passWord: 'Doctor', phone: '012313', fullName: 'Bác sĩ Minh', gender: 'Nam', role: 'Doctor', img: null },
      { id: 1002, userName: 'DrHung', passWord: 'Doctor', phone: '012313', fullName: 'Bác sĩ Hùng', gender: 'Nam', role: 'Doctor', img: null },
      { id: 1003, userName: 'DrDieu', passWord: 'Doctor', phone: '012313', fullName: 'Bác sĩ Diệu', gender: 'Nữ', role: 'Doctor', img: null },
    ],
    doctors: [
      { id: 1, userId: 1000, birthday: '2000-01-01', serviceId: 2, roomId: 2, description: 'Trưởng khoa', timeWorkId: 2 },
      { id: 2, userId: 1001, birthday: '1999-01-01', serviceId: 1, roomId: 1, description: 'Phó khoa', timeWorkId: 1 },
      { id: 3, userId: 1002, birthday: '1998-01-01', serviceId: 3, roomId: 3, description: 'Thạc sĩ', timeWorkId: 3 },
      { id: 4, userId: 1003, birthday: '1997-01-01', serviceId: 4, roomId: 4, description: 'Tiến sĩ', timeWorkId: 1 },
    ],
    rooms: [
      { id: 1, name: 'P101', location: 'Tầng 1' },
      { id: 2, name: 'P102', location: 'Tầng 1' },
      { id: 3, name: 'P103', location: 'Tầng 1' },
      { id: 4, name: 'P104', location: 'Tầng 1' },
      { id: 5, name: 'P201', location: 'Tầng 2' },
      { id: 6, name: 'P302', location: 'Tầng 2' },
      { id: 7, name: 'P403', location: 'Tầng 2' },
      { id: 8, name: 'P504', location: 'Tầng 2' },
    ],
    categories: [
      { id: 1, name: 'Khám theo ngày' },
      { id: 2, name: 'Khám theo liệu trình' },
    ],
    services: [
      { id: 1, name: 'Khám mắt', price: 100000, categoryId: 1, img: null },
      { id: 2, name: 'Khám da liễu', price: 200000, categoryId: 2, img: null },
      { id: 3, name: 'Khám tai mũi họng', price: 300000, categoryId: 2, img: null },
      { id: 4, name: 'Khám tim mạch', price: 400000, categoryId: 1, img: null },
      { id: 5, name: 'Khám nội khoa', price: 500000, categoryId: 1, img: null },
      { id: 6, name: 'Khám ngoại khoa', price: 600000, categoryId: 1, img: null },
      { id: 7, name: 'Khám sản khoa', price: 700000, categoryId: 1, img: null },
    ],
    files: [],
    timeWorks: [
      { id: 1, session: 'Buổi sáng' },
      { id: 2, session: 'Buổi chiều' },
      { id: 3, session: 'Cả ngày' },
    ],
    timeWorkDetails: [
      { id: 1, timeWorkId: 1, time: '7:00-8:00' },
      { id: 2, timeWorkId: 1, time: '8:15-9:15' },
      { id: 3, timeWorkId: 1, time: '9:30-10:30' },
      { id: 4, timeWorkId: 1, time: '10:45-11:45' },
      { id: 5, timeWorkId: 2, time: '14:00-15:00' },
      { id: 6, timeWorkId: 2, time: '15:15-16:15' },
      { id: 7, timeWorkId: 2, time: '16:30-17:30' },
      { id: 8, timeWorkId: 3, time: '7:00-8:00' },
      { id: 9, timeWorkId: 3, time: '8:15-9:15' },
      { id: 10, timeWorkId: 3, time: '9:30-10:30' },
      { id: 11, timeWorkId: 3, time: '10:45-11:45' },
      { id: 12, timeWorkId: 3, time: '14:00-15:00' },
      { id: 13, timeWorkId: 3, time: '15:15-16:15' },
      { id: 14, timeWorkId: 3, time: '16:30-17:30' },
    ],
    orders: [],
    orderDoctors: [],
    orderDetails: [],
    seq: {},
    sessionUserId: null,
    cart: [],
  };
  for (const key of Object.keys(db) as (keyof DbState)[]) {
    const v = db[key];
    if (Array.isArray(v) && v.length && 'id' in v[0]) {
      db.seq[key] = Math.max(...(v as { id: number }[]).map((r) => r.id));
    }
  }
  return db;
}
