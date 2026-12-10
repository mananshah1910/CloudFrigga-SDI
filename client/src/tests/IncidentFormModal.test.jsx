import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IncidentFormModal } from '../components/IncidentFormModal';

describe('IncidentFormModal', () => {
  it('validates description length and submits parsed payload', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <IncidentFormModal
        isOpen
        onClose={onClose}
        onSubmit={onSubmit}
        runbooks={[{ _id: 'rb1', service: 'auth-api', title: 'Auth Recovery' }]}
      />
    );

    await user.type(screen.getByLabelText(/Incident Title/i), 'Elevated 502 errors');
    await user.type(screen.getByLabelText(/Affected Service/i), 'auth-api');
    await user.type(screen.getByLabelText(/Impact & Symptoms/i), 'Too short');
    await user.click(screen.getByRole('button', { name: /Declare Incident/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 10 characters/i);
    expect(onSubmit).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/Impact & Symptoms/i));
    await user.type(
      screen.getByLabelText(/Impact & Symptoms/i),
      'Auth API returning 502 errors on 5% of production requests.'
    );
    await user.type(screen.getByLabelText(/Tags/i), 'oauth, us-east-1');
    await user.click(screen.getByRole('button', { name: /Declare Incident/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Elevated 502 errors',
        service: 'auth-api',
        severity: 'SEV-2',
        tags: ['oauth', 'us-east-1'],
      })
    );
  });
});
