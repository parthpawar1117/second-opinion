import { describe, expect, it } from 'vitest'
import { sameSubject, subjectWords } from '../src/core/subject'

describe('sameSubject', () => {
  const about = subjectWords('Indian students who left to go abroad')
  it('allows one missing word when the answer is short', () => {
    expect(sameSubject(about, 'It fell to 6,19,264.', 'Visa curbs worry students going abroad')).toBe(true)
  })
  it('still refuses a different subject', () => {
    expect(sameSubject(about, 'It fell to 6,19,264.', 'Tractor sales in rural markets')).toBe(false)
    expect(sameSubject(subjectWords('women in the workforce'), '40% of cancers are preventable.', 'Cancer facts')).toBe(false)
  })
})
