import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as appsApi from '../api/applications';
import DashboardPage from '../pages/DashboardPage';

vi.mock('../api/applications', () => ({
  listApplications: vi.fn(),
  getStats: vi.fn(),
  updateApplication: vi.fn(),
}));

const job = (company) => ({ id: company, company, role: 'Intern', status: 'applied' });
const results = (...items) => ({ items, total: items.length, page: 1, pages: 1 });
const renderDashboard = () => render(<MemoryRouter><DashboardPage /></MemoryRouter>);

beforeEach(() => {
  vi.resetAllMocks();
  appsApi.getStats.mockResolvedValue(null);
});

it('keeps the latest search results when an older response arrives last', async () => {
  const earlier = Promise.withResolvers();
  appsApi.listApplications.mockImplementation(({ search }) => {
    if (search === 'a') return earlier.promise;
    return Promise.resolve(search === 'ab' ? results(job('Abacus')) : results());
  });
  renderDashboard();
  const search = screen.getByRole('searchbox');
  fireEvent.change(search, { target: { value: 'a' } });
  await waitFor(() => expect(appsApi.listApplications).toHaveBeenCalledWith(expect.objectContaining({ search: 'a' })));
  fireEvent.change(search, { target: { value: '  ab  ' } });
  expect(await screen.findByText('Abacus')).toBeInTheDocument();

  await act(async () => earlier.resolve(results(job('Acme'))));
  expect(screen.queryByText('Acme')).not.toBeInTheDocument();
  expect(screen.getByText('Abacus')).toBeInTheDocument();
});

it('returns to the last available page when a status change removes the only match on page two', async () => {
  const firstPage = Array.from({ length: 10 }, (_, i) => job(`Company ${i}`));
  const last = job('Last');
  appsApi.listApplications
    .mockResolvedValueOnce(results())
    .mockResolvedValueOnce({ items: firstPage, total: 11, page: 1, pages: 2 })
    .mockResolvedValueOnce({ items: [last], total: 11, page: 2, pages: 2 })
    .mockResolvedValueOnce({ items: [], total: 10, page: 2, pages: 1 })
    .mockResolvedValueOnce(results(...firstPage));
  appsApi.updateApplication.mockResolvedValue({ ...last, status: 'interviewing' });

  renderDashboard();
  fireEvent.change(screen.getByLabelText('Filter by status'), { target: { value: 'applied' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
  fireEvent.change(await screen.findByLabelText('Change status for Last'), { target: { value: 'interviewing' } });

  expect(await screen.findByText('Company 0')).toBeInTheDocument();
  expect(appsApi.updateApplication).toHaveBeenCalledWith(last.id, { status: 'interviewing' });
  expect(appsApi.listApplications).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, status: 'applied' }));
});
