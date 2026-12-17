import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApplicationForm from '../components/ApplicationForm';

describe('<ApplicationForm>', () => {
  it('shows validation errors and does not submit when required fields are empty', async () => {
    const onSubmit = vi.fn();
    render(<ApplicationForm submitLabel="Save" onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByText('Company is required')).toBeInTheDocument();
    expect(screen.getByText('Role is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits trimmed values', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<ApplicationForm submitLabel="Save" onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.type(screen.getByLabelText('Company *'), '  Acme  ');
    await userEvent.type(screen.getByLabelText('Role *'), 'SDE Intern');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ company: 'Acme', role: 'SDE Intern', status: 'wishlist' }));
  });

  it('shows field errors returned by the server', async () => {
    const serverError = { response: { data: { error: { message: 'Validation failed', details: [{ field: 'jobUrl', message: 'Job URL must be a valid http(s) URL' }] } } } };
    const onSubmit = vi.fn().mockRejectedValue(serverError);
    render(<ApplicationForm submitLabel="Save" onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.type(screen.getByLabelText('Company *'), 'Acme');
    await userEvent.type(screen.getByLabelText('Role *'), 'Intern');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed');
    expect(screen.getByText('Job URL must be a valid http(s) URL')).toBeInTheDocument();
  });

  it('pre-fills values when editing, converting ISO dates for date inputs', () => {
    const initial = { company: 'Globex', role: 'Intern', status: 'offer', appliedDate: '2026-12-01T00:00:00.000Z', notes: null };
    render(<ApplicationForm initial={initial} submitLabel="Save" onSubmit={() => {}} onCancel={() => {}} />);
    expect(screen.getByLabelText('Company *')).toHaveValue('Globex');
    expect(screen.getByLabelText('Applied on')).toHaveValue('2026-12-01');
    expect(screen.getByLabelText('Status')).toHaveValue('offer');
  });
});
