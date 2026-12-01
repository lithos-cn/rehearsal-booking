// miniprogram/utils/time.js
const START_HOUR = 8
const END_HOUR   = 22
const SLOT_MIN   = 30
const DAY_START  = START_HOUR * 60  // 480

function pad(n) { return String(n).padStart(2, '0') }

function minutesToTime(m) { return `${pad(Math.floor(m / 60))}:${pad(m % 60)}` }
function timeToMinutes(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m }

function generateSlots() {
  const slots = []
  for (let m = DAY_START; m < END_HOUR * 60; m += SLOT_MIN) {
    slots.push({
      startMinutes: m, endMinutes: m + SLOT_MIN,
      startTime: minutesToTime(m), endTime: minutesToTime(m + SLOT_MIN),
      label: minutesToTime(m),
    })
  }
  return slots
}

/**
 * 将预约数据和锁定数据合并成时间轴行数组
 */
function computeTimelineRows(bookings, lockedSlots) {
  const rows = []
  for (let m = DAY_START; m < END_HOUR * 60; m += SLOT_MIN) {
    const booking = bookings.find(b => b.start_minutes <= m && b.end_minutes > m)
    const lock    = lockedSlots.find(l => l.start_minutes <= m && l.end_minutes > m)
    const isHour  = (m % 60 === 0)

    if (booking) {
      const isFirst  = booking.start_minutes === m
      const slotCount = (booking.end_minutes - booking.start_minutes) / SLOT_MIN
      rows.push({
        m, startTime: minutesToTime(m), isHour,
        status: 'booked', roomType: booking.room_type,
        isFirst, slotCount,
        booking: isFirst ? { ...booking, startTime: booking.start_time, endTime: booking.end_time } : null,
        bookingId: booking.id,
      })
    } else if (lock) {
      const isFirst  = lock.start_minutes === m
      const slotCount = (lock.end_minutes - lock.start_minutes) / SLOT_MIN
      rows.push({
        m, startTime: minutesToTime(m), isHour,
        status: 'locked',
        isFirst, slotCount,
        lock: isFirst ? lock : null,
        lockId: lock.id,
      })
    } else {
      rows.push({ m, startTime: minutesToTime(m), isHour, status: 'available' })
    }
  }
  return rows
}

function getDateRange(days = 14) {
  const dates    = []
  const today    = new Date()
  const DAY_NAMES = ['日','一','二','三','四','五','六']
  for (let i = 0; i < days; i++) {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    dates.push({
      dateStr:   formatDate(d),
      day:       d.getDate(),
      month:     d.getMonth() + 1,
      dayName:   DAY_NAMES[d.getDay()],
      isToday:   i === 0,
      isWeekend: d.getDay() === 0 || d.getDay() === 6,
    })
  }
  return dates
}

function formatDate(d) {
  const date = typeof d === 'string' ? new Date(d) : d
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function formatDateCN(dateStr) {
  const d = new Date(dateStr)
  const DAY_NAMES = ['日','一','二','三','四','五','六']
  return `${d.getMonth() + 1}月${d.getDate()}日 周${DAY_NAMES[d.getDay()]}`
}

function getEndTimeOptions(startMinutes) {
  const opts = []
  for (let m = startMinutes + SLOT_MIN; m <= END_HOUR * 60; m += SLOT_MIN) {
    opts.push({ label: minutesToTime(m), value: m })
  }
  return opts
}

module.exports = {
  minutesToTime, timeToMinutes,
  generateSlots, computeTimelineRows,
  getDateRange, formatDate, formatDateCN,
  getEndTimeOptions,
  DAY_START, START_HOUR, END_HOUR, SLOT_MIN,
}
