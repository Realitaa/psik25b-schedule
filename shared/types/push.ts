/** Jenis notifikasi yang bisa dipilih tiap perangkat */
export type PushTopic = 'schedule' | 'task' | 'event' | 'info' | 'deadline' | 'class'

export interface SavePushDeviceDTO {
  /** Firebase Installation ID milik perangkat ini */
  fid: string
  topics: PushTopic[]
}

/** Isi pesan FCM. Service worker yang menampilkannya. */
export interface PushPayload {
  title: string
  body: string
  /** Alamat di situs ini, misalnya "/#tasks" */
  url: string
  /** Notifikasi dengan tag yang sama saling menggantikan */
  tag: string
}
