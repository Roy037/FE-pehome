import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { callRegisterEmployer } from '@/config/api';
import { store } from '@/redux/store';
import { EmployerCard } from './employer-auth';

vi.mock('@/config/api', async importOriginal => ({
    ...(await importOriginal<typeof import('@/config/api')>()),
    callRegisterEmployer: vi.fn().mockResolvedValue({ data: { id: 1 } }),
    callFetchOAuthProviders: vi.fn().mockResolvedValue({ data: [{ code: 'GOOGLE', enabled: true }] }),
}));

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('keeps a wrong tax code on step 1 and sends both steps together', async () => {
    render(
        <MemoryRouter>
            <EmployerCard mode="register" onModeChange={() => undefined} />
        </MemoryRouter>,
    );
    fill('Tên công ty', 'Công ty Bình Minh');
    fill('Địa chỉ', 'Hà Nội');
    fill('Mã số thuế', '10393847643');
    fill('Số điện thoại công ty', '0909682204');
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await screen.findByText(/Cần 10 số/);
    expect(screen.queryByLabelText('Email công việc')).toBeNull();

    fill('Mã số thuế', '0103938476');
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await screen.findByLabelText('Email công việc');
    fill('Họ tên người liên hệ', 'Lê An');
    fill('Email công việc', 'hr@example.com');
    fill('Mật khẩu', 'matkhau1');
    fill('Xác nhận mật khẩu', 'matkhau1');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Gửi đăng ký' }));

    await waitFor(() =>
        expect(callRegisterEmployer).toHaveBeenCalledWith(
            expect.objectContaining({
                companyName: 'Công ty Bình Minh',
                taxCode: '0103938476',
                email: 'hr@example.com',
                acceptTerms: true,
            }),
        ),
    );
});

it('offers social sign-in to employers and returns them to the management area', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={['/nha-tuyen-dung/dang-nhap']}>
                <EmployerCard mode="login" onModeChange={() => undefined} />
            </MemoryRouter>
        </Provider>,
    );
    const google = screen.getByRole('button', { name: 'Tiếp tục với Google' });
    await waitFor(() => expect(google).toHaveProperty('disabled', false));
    fireEvent.click(google);
    expect(assign).toHaveBeenCalledWith(expect.stringContaining('/oauth/google/authorize?next=%2Fadmin'));
    vi.unstubAllGlobals();
});
