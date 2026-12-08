// The host calls this function body with sdk. Each course field needs a separate grant.
const rows = []
for (const [i, course] of sdk.courses.entries()) {
  if (!course.attempts) continue
  const attempts = course.attempts
  const row = {
    label: (course.title || '课程 ' + (i + 1)).slice(0, 120),
    value: attempts.length + ' 次作答'
  }
  if (attempts.length) {
    const score = attempts.reduce((sum, item) => sum + item.credit, 0)
    row.percent = Math.round(100 * score / attempts.length)
  }
  rows.push(row)
  if (rows.length === 40) break
}
return { text: rows.length ? '练习小结' : '请检查练习记录权限，或先添加课程。', rows }
