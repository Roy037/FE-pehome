import { CSSProperties, useState } from 'react';
import { convertSlug } from '@/config/utils';
import styles from '@/styles/client.module.scss';

interface IProps {
    name?: string;
    logo?: string;
    size?: number;
    className?: string;
}

export const logoSources = (name?: string, logo?: string) =>
    [
        logo ? `${import.meta.env.VITE_BACKEND_URL}/storage/company/${logo}` : '',
        name ? `/logos/${convertSlug(name)}.webp` : '',
    ].filter(Boolean);

const CompanyLogo = ({ name, logo, size = 48, className }: IProps) => {
    const [failed, setFailed] = useState<string[]>([]);
    const source = logoSources(name, logo).find(item => !failed.includes(item));
    const initials = (name || 'Poly Careers')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(word => word[0])
        .join('')
        .toUpperCase();

    return (
        <span
            className={`${styles.companyLogo} ${className ?? ''}`}
            style={{ '--logo-size': `${size}px` } as CSSProperties}
        >
            {source ? (
                <img
                    src={source}
                    alt={`Logo ${name || 'công ty'}`}
                    loading="lazy"
                    data-bundled={source.startsWith('/logos/') || undefined}
                    onError={() => setFailed(list => [...list, source])}
                />
            ) : (
                <span role="img" aria-label={`Logo ${name || 'công ty'}`}>
                    {initials}
                </span>
            )}
        </span>
    );
};

export default CompanyLogo;
