import type { AiSettingsDTO, AiSettingsSelect } from '#shared/types'
import { aiSettingsRepository, type AiSettingsRepository } from '../repositories/ai-settings.repository'
import { completeChat, type AiConfig } from '../utils/chat-completion'
import { ValidationException } from '../utils/exceptions'
import { openSecret, sealSecret } from '../utils/secret-box'

export class AiSettingsService {
  constructor(private readonly repo: AiSettingsRepository = aiSettingsRepository) {}

  async getSettings(): Promise<AiSettingsSelect | null> {
    const row = await this.repo.find()
    return row ? { baseUrl: row.baseUrl, model: row.model, hasKey: await openSecret(row.apiKey) !== null } : null
  }

  /** null bila belum diisi, atau kuncinya tidak bisa dibuka lagi */
  async getConfig(): Promise<AiConfig | null> {
    const row = await this.repo.find()
    const apiKey = row && await openSecret(row.apiKey)
    return row && apiKey ? { baseUrl: row.baseUrl, model: row.model, apiKey } : null
  }

  async saveSettings(dto: AiSettingsDTO): Promise<void> {
    const { baseUrl, model, apiKey } = await this.resolve(dto)
    await this.repo.save({ baseUrl, model, apiKey: await sealSecret(apiKey) })
  }

  async deleteSettings(): Promise<void> {
    await this.repo.delete()
  }

  /** Mencoba isian di formulir sebelum disimpan */
  async testSettings(dto: AiSettingsDTO): Promise<void> {
    await completeChat(await this.resolve(dto), [{ role: 'user', content: 'Jawab dengan satu kata: siap' }], { timeoutMs: 30_000 })
  }

  /** Kunci yang tersimpan hanya boleh terkirim ke alamat asalnya */
  private async resolve({ baseUrl, model, apiKey }: AiSettingsDTO): Promise<AiConfig> {
    if (apiKey) return { baseUrl, model, apiKey }
    const saved = await this.getConfig()
    if (!saved) throw new ValidationException('Kunci API wajib diisi')
    if (saved.baseUrl !== baseUrl) throw new ValidationException('Isi ulang kunci API, karena alamatnya berubah')
    return { baseUrl, model, apiKey: saved.apiKey }
  }
}

export const aiSettingsService = new AiSettingsService()
