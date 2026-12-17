import { validateApplication, validateAuth } from '../utils/validation';
import jobUrls from '../../../tests/fixtures/job-urls.json';

const base = { company: 'Acme', role: 'Intern', jobUrl: '', notes: '', appliedDate: '', followUpDate: '' };

describe('validateApplication', () => {
  it('accepts a minimal valid application', () => {
    expect(validateApplication(base)).toEqual({});
  });

  it('requires company and role (whitespace does not count)', () => {
    expect(validateApplication({ ...base, company: '  ', role: '' })).toMatchObject({
      company: expect.any(String), role: expect.any(String),
    });
  });

  it.each(jobUrls)('validates job URL "$url" (valid = $valid)', ({ url, valid }) => {
    expect(validateApplication({ ...base, jobUrl: url }).jobUrl === undefined).toBe(valid);
  });

  it('flags a follow-up date before the applied date', () => {
    const errors = validateApplication({ ...base, appliedDate: '2026-12-10', followUpDate: '2026-12-01' });
    expect(errors.followUpDate).toBeDefined();
  });

  it('allows a follow-up on the application date', () => {
    const errors = validateApplication({ ...base, appliedDate: '2026-12-10', followUpDate: '2026-12-10' });
    expect(errors.followUpDate).toBeUndefined();
  });
});

describe('validateAuth', () => {
  it('needs a name and an 8+ char password when registering', () => {
    const errors = validateAuth({ name: '', email: 'a@b.co', password: 'short' }, { isRegister: true });
    expect(Object.keys(errors).sort()).toEqual(['name', 'password']);
  });

  it('only needs email + any password to log in', () => {
    expect(validateAuth({ name: '', email: 'a@b.co', password: 'x' }, { isRegister: false })).toEqual({});
  });
});
