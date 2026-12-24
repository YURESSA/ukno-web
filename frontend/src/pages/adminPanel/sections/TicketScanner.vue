<template>
  <n-modal
    show
    preset="card"
    title="Проверка QR-билета"
    style="width: min(480px, calc(100vw - 24px))"
    :closable="!admitting"
    :mask-closable="!pending"
    :close-on-esc="!pending"
    @update:show="emit('close')"
  >
    <n-space vertical size="large">
      <n-alert v-if="error" type="error" role="alert">{{ error }}</n-alert>
      <template v-if="!ticket">
        <video ref="video" v-show="camera" muted playsinline />
        <n-space>
          <n-button type="primary" :disabled="busy" @click="camera ? stopCamera() : openCamera()">
            {{ camera ? 'Остановить камеру' : 'Включить камеру' }}
          </n-button>
          <n-button :disabled="busy" @click="fileInput.click()">Загрузить фото</n-button>
          <input ref="fileInput" type="file" accept="image/*" hidden @change="readPhoto" />
        </n-space>
        <details>
          <summary>Ввести код вручную</summary>
          <form @submit.prevent="check(code)">
            <n-input v-model:value="code" :disabled="busy" placeholder="Код билета" />
            <n-button attr-type="submit" :disabled="busy || !code.trim()">Проверить</n-button>
          </form>
        </details>
        <span v-if="busy" role="status">Проверяем билет…</span>
      </template>
      <template v-else>
        <n-alert v-if="success" type="success" role="status">{{ success }}</n-alert>
        <div>
          <strong>{{ ticket.full_name }}</strong>
          <div>{{ ticket.event_title }}</div>
          Бронь №{{ ticket.reservation_id }} · Сеанс №{{ ticket.session_id }}
          <div v-if="ticket.session_start_datetime">
            {{ new Date(ticket.session_start_datetime).toLocaleString('ru-RU') }}
          </div>
        </div>
        <n-tag :type="ticket.can_enter ? 'success' : 'warning'">
          {{ statuses[ticket.status] || 'Вход недоступен' }}
        </n-tag>
        <div class="counts">
          <div>
            В брони<strong>{{ ticket.participants_count }}</strong>
          </div>
          <div>
            Вошли<strong>{{ ticket.checked_in_count }}</strong>
          </div>
          <div>
            Осталось<strong>{{ ticket.remaining_count }}</strong>
          </div>
        </div>
        <template v-if="ticket.can_enter">
          <label for="entry-count">Входят сейчас</label>
          <n-input-number
            v-model:value="count"
            :input-props="{ id: 'entry-count' }"
            :min="1"
            :max="ticket.remaining_count"
            :disabled="!!pending"
          />
          <n-button
            block
            type="primary"
            :loading="admitting"
            :disabled="
              busy || !Number.isInteger(count) || count < 1 || count > ticket.remaining_count
            "
            @click="admit"
          >
            {{ pending ? 'Повторить отметку входа' : 'Отметить вход' }}
          </n-button>
        </template>
        <n-button block :disabled="!!pending || busy" @click="reset"
          >Проверить другой билет</n-button
        >
      </template>
    </n-space>
  </n-modal>
</template>

<script setup>
import { ref, onBeforeUnmount } from 'vue'
import { NAlert, NButton, NInput, NInputNumber, NModal, NSpace, NTag } from 'naive-ui'
import jsQR from 'jsqr'
import { useDataStore } from '@/stores/counter'
import { getApiErrorMessage } from '@/utils/apiError'

const emit = defineEmits(['close'])
const store = useDataStore()
const statuses = {
  valid: 'Вход разрешён',
  partially_used: 'Часть группы уже вошла',
  fully_used: 'Все участники уже вошли',
  cancelled: 'Бронь отменена',
  unavailable: 'Событие недоступно',
  unpaid: 'Бронь не оплачена',
  wrong_session: 'Билет на другой сеанс',
}
const ticket = ref(null)
const code = ref('')
const error = ref('')
const success = ref('')
const count = ref(1)
const busy = ref(false)
const admitting = ref(false)
const pending = ref(null)

function reset() {
  ticket.value = null
  code.value = ''
  error.value = ''
  success.value = ''
  count.value = 1
}

async function check(value) {
  if (busy.value || ticket.value || !value.trim()) return
  stopCamera()
  busy.value = true
  error.value = ''
  code.value = value.trim()
  try {
    ticket.value = await store.checkAdminTicket(code.value)
  } catch (err) {
    error.value = getApiErrorMessage(err, 'Не удалось проверить билет.')
  } finally {
    busy.value = false
  }
}

async function admit() {
  if (admitting.value || !ticket.value?.can_enter) return
  error.value = ''
  success.value = ''
  if (!crypto.randomUUID) {
    error.value = 'Для регистрации входа откройте админку по HTTPS.'
    return
  }
  pending.value ??= {
    ticket: code.value,
    session_id: ticket.value.session_id,
    count: count.value,
    request_id: crypto.randomUUID(),
  }
  admitting.value = true
  try {
    const data = await store.admitAdminTicket(pending.value)
    ticket.value = data.ticket
    success.value = data.replayed
      ? 'Этот вход уже зарегистрирован. Повторно пропускать гостей не нужно.'
      : 'Вход отмечен. Участников: ' + data.admission.participants_count
    count.value = 1
    pending.value = null
  } catch (err) {
    const status = err.response?.status
    if (status >= 400 && status < 500 && status !== 408) {
      pending.value = null
      ticket.value = null
      count.value = 1
      if (status === 409) await check(code.value)
      error.value ||= getApiErrorMessage(err)
    } else {
      error.value =
        'Сервер не подтвердил вход. Повторите отметку этой же кнопкой, чтобы исключить двойной учёт.'
    }
  } finally {
    admitting.value = false
  }
}

const video = ref(null)
const fileInput = ref(null)
const camera = ref(false)
const canvas = document.createElement('canvas')
let timer
let generation = 0

function decode(source, width, height) {
  const scale = Math.min(1, 1400 / Math.max(width, height))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  const frame = context.getImageData(0, 0, canvas.width, canvas.height)
  return jsQR(frame.data, frame.width, frame.height)?.data
}

function stopCamera() {
  generation++
  clearTimeout(timer)
  camera.value = false
  video.value?.srcObject?.getTracks().forEach((track) => track.stop())
  if (video.value) video.value.srcObject = null
}
onBeforeUnmount(stopCamera)

function scan() {
  const player = video.value
  try {
    const result = player.readyState >= 2 && decode(player, player.videoWidth, player.videoHeight)
    if (result?.trim()) return check(result)
    timer = setTimeout(scan, 200)
  } catch {
    stopCamera()
    error.value = 'Не удалось прочитать кадр. Загрузите фото QR-кода.'
  }
}

async function openCamera() {
  const attempt = generation
  error.value = ''
  camera.value = true
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
    })
    if (attempt !== generation) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    video.value.srcObject = stream
    await video.value.play()
    if (attempt === generation) scan()
  } catch {
    if (attempt !== generation) return
    stopCamera()
    error.value = 'Камера недоступна. Проверьте разрешение браузера и HTTPS или загрузите фото.'
  }
}

async function readPhoto(event) {
  const [file] = event.target.files
  event.target.value = ''
  if (!file || busy.value) return
  stopCamera()
  if (file.size > 15 * 1024 * 1024) {
    error.value = 'Выберите изображение до 15 МБ.'
    return
  }
  busy.value = true
  error.value = ''
  const url = URL.createObjectURL(file)
  const attempt = generation
  let result
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (attempt !== generation) return
    result = decode(image, image.naturalWidth, image.naturalHeight)
    if (!result?.trim()) error.value = 'QR-код не найден. Попробуйте более чёткое фото.'
  } catch {
    error.value = 'Не удалось открыть изображение.'
  } finally {
    URL.revokeObjectURL(url)
    busy.value = false
  }
  if (result) await check(result)
}
</script>

<style scoped>
video {
  display: block;
  width: 100%;
  max-height: 38vh;
  background: #111;
}
summary {
  cursor: pointer;
}
form,
.counts {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.counts {
  justify-content: space-around;
  text-align: center;
}
.counts strong {
  display: block;
  font-size: 22px;
}
@media (max-width: 600px) {
  form { flex-direction: column; }
  .counts { flex-wrap: wrap; }
}
</style>
