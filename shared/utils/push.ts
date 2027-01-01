import type { PushTopic } from '../types'

export const PUSH_TOPICS: Array<{ value: PushTopic, label: string, description: string }> = [
  { value: 'schedule', label: 'Perubahan jadwal', description: 'Kuliah dipindah, ditiadakan, atau ditambah.' },
  { value: 'class', label: 'Pengingat kuliah', description: 'Sekitar 30 menit sebelum kuliah dimulai.' },
  { value: 'task', label: 'Tugas baru', description: 'Saat pengurus menambahkan tugas.' },
  { value: 'event', label: 'Event baru', description: 'Ujian, presentasi, dan sejenisnya.' },
  { value: 'info', label: 'Info baru', description: 'Pengumuman untuk sebuah mata kuliah.' },
  { value: 'deadline', label: 'Pengingat tenggat', description: 'Sore hari sebelum tugas dikumpulkan atau event berlangsung.' }
]

export const ALL_PUSH_TOPICS: PushTopic[] = PUSH_TOPICS.map(topic => topic.value)
