// Tipe dasar untuk semua record PocketBase.
export interface BaseRecord {
  id: string
  collectionId?: string
  collectionName?: string
  created?: string
  updated?: string
  [key: string]: any
}

// Tipe data user yang sedang login.
export interface AuthUser {
  id: string
  username: string
  email?: string
  siswa?: string
  program_keahlian?: string
  [key: string]: any
}

// Tipe data peserta PKL.
export interface Student extends BaseRecord {
  nama?: string
  kelas?: string
  currentMood?: MoodOption | null
  guru_pembimbing?: string
  program_keahlian?: string
  expand?: Record<string, any>
}

// Tipe data akun peserta yang terhubung ke data siswa.
export interface StudentUser extends BaseRecord {
  username?: string
  email?: string
  siswa?: string
  program_keahlian?: string
  expand?: {
    siswa?: Student
    [key: string]: any
  }
}

// Tipe data elemen capaian pembelajaran.
export interface Element extends BaseRecord {
  elemen?: string
  cp?: string
  tujuan?: string
  program_keahlian?: string
}

// Tipe data IDUKA atau tempat PKL.
export interface Iduka extends BaseRecord {
  nama?: string
  pimpinan?: string
  kontak?: string
  email?: string
  pembimbing_iduka?: string
  pembimbing_sekolah?: string
  program_keahlian?: string
  expand?: Record<string, any>
}

// Tipe data pemetaan siswa ke IDUKA.
export interface Mapping extends BaseRecord {
  iduka?: string
  siswa?: string
  program_keahlian?: string
  expand?: {
    iduka?: Iduka
    siswa?: Student
    [key: string]: any
  }
}

// Tipe data pemetaan guru pembimbing.
export interface TeacherMapping extends BaseRecord {
  pembimbing?: string
  siswa?: string[]
  program_keahlian?: string[]
}

// Tipe status kelengkapan pemetaan siswa.
export interface MappingFlags {
  hasMappingIduka: boolean
  hasMappingTeacher: boolean
}

// Tipe data jurnal harian.
export interface Journal extends BaseRecord {
  deskripsi?: string
  elemen?: string
  siswa?: string
  pembimbing?: string
  iduka?: string
  isValid?: boolean
  isDraft?: boolean
  isComment?: boolean
  foto?: string
  expand?: {
    elemen?: Element
    iduka?: Iduka
    siswa?: Student
    [key: string]: any
  }
}

// Tipe data komentar jurnal.
export interface JournalComment extends BaseRecord {
  idJurnal?: string
  komentar?: string
  pembimbing?: string
  isOpen?: boolean
}

// Tipe data nilai atau sertifikat peserta.
export interface Grade extends BaseRecord {
  nilai_elemen1?: number
  nilai_elemen2?: number
  nilai_elemen3?: number
  nilai_elemen4?: number
  foto_jurnal_nilai?: string
  logo?: string
  iduka?: string
  siswa?: string
  program_keahlian?: string
  pj_penandatangan?: string
  nama_pj_penandatangan?: string
  nomor_pegawai?: string
  nomor_sertifikat?: string
  isEntrust?: boolean
  isValid?: boolean
  expand?: Record<string, any>
}

// Tipe data proyek peserta.
export interface Project extends BaseRecord {
  judul?: string
  deskripsi?: string
  url?: string
  catatan_guru?: string
  program_keahlian?: string
  siswa?: string
  iduka?: string
  pembimbing?: string
  expand?: Record<string, any>
}

// Tipe data pilihan mood.
export interface MoodOption {
  name: string
  emoji: string
}

// Tipe respons daftar record dari PocketBase.
export interface ListResponse<T> {
  items: T[]
  page: number
  perPage: number
  totalItems: number
  totalPages: number
}

// Tipe event realtime PocketBase.
export interface RealtimeEvent<T> {
  action: 'create' | 'update' | 'delete'
  record: T
}

// Tipe hasil statistik jurnal pada halaman Home.
export interface JournalStats {
  total: number
  notValid: number
  corresponding: number
  notCorresponding: number
  percentage: number
  description: string
}
