import { useEffect, useState } from 'react';
import { Popconfirm, message } from 'antd';
import { ArrowRight as PiArrowRight, Bell as PiBell, TelegramLogo as PiTelegramLogo } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { sfIn } from 'spring-filter-query-builder';
import { callFetchJob, callFetchTelegram, callLinkTelegram, callUnlinkTelegram } from '@/config/api';
import { formatSalary, jobPath, openJobsFilter } from '@/config/utils';
import { skillMatch } from '@/components/client/account.tabs';
import { IJob } from '@/types/backend';
import p from '@/styles/profile.module.scss';

const top = (job: IJob) => Math.max(job.salary, job.salaryMax ?? 0);
type Suggestion = { total: number; best: IJob; percent: number; skillIds: string[] } | 'none' | 'error' | null;

/** The open job that shares the most skills with the profile, out of the newest 50 that share any. */
export const JobSuggestion = ({
    name,
    skills,
    onAddSkills,
}: {
    name: string;
    skills: string[];
    onAddSkills: () => void;
}) => {
    const [state, setState] = useState<Suggestion>(null);
    const key = skills.join('|');

    useEffect(() => {
        if (!skills.length) return;
        let live = true;
        (async () => {
            try {
                // the filter builder does not escape quotes; such a free-text skill name cannot match a listed skill anyway
                const names = skills.filter(name => !/['"\\]/.test(name));
                if (!names.length) return setState('none');
                const filter = `${openJobsFilter()} and ${sfIn('skills.name', names).toString()}`;
                const res = await callFetchJob(
                    `page=1&size=50&sort=createdAt,desc&filter=${encodeURIComponent(filter)}`,
                );
                if (!live) return;
                if (!res.data) throw new Error();
                const ranked = res.data.result
                    .map(job => ({
                        job,
                        percent:
                            skillMatch(
                                job.skills?.map(skill => skill.name ?? ''),
                                skills,
                            ) ?? 0,
                    }))
                    .sort(
                        (a, b) =>
                            b.percent - a.percent ||
                            (b.job.salaryMax ?? b.job.salary) - (a.job.salaryMax ?? a.job.salary),
                    );
                if (!ranked.length) return setState('none');
                const mine = new Set(skills.map(name => name.trim().toLowerCase()));
                const skillIds = [
                    ...new Set(
                        res.data.result.flatMap(job =>
                            (job.skills ?? [])
                                .filter(skill => mine.has((skill.name ?? '').trim().toLowerCase()))
                                .map(skill => String(skill.id)),
                        ),
                    ),
                ];
                setState({ total: res.data.meta.total, best: ranked[0].job, percent: ranked[0].percent, skillIds });
            } catch {
                if (live) setState('error');
            }
        })();
        return () => {
            live = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    return (
        <section className={p.suggest}>
            <h2>Gợi ý việc làm ngay</h2>
            {!skills.length ? (
                <>
                    <p>Thêm kỹ năng vào hồ sơ để xem việc làm đang mở cần đúng những kỹ năng đó.</p>
                    <button type="button" onClick={onAddSkills}>
                        Thêm kỹ năng
                    </button>
                </>
            ) : state === null ? (
                <p>Đang tìm việc làm phù hợp…</p>
            ) : state === 'error' ? (
                <p>Chưa tải được gợi ý. Tải lại trang để thử lại.</p>
            ) : state === 'none' ? (
                <p>Chưa có việc làm đang mở cần các kỹ năng trong hồ sơ của bạn.</p>
            ) : (
                <>
                    <p>
                        Có <strong>{state.total} việc làm</strong> đang mở cần kỹ năng của{' '}
                        {name.trim().split(/\s+/).pop()}. Khớp nhất là{' '}
                        <Link to={jobPath(state.best)}>{state.best.name}</Link>
                        {state.best.company?.name && ` tại ${state.best.company.name}`}
                        {top(state.best) > 0
                            ? `, lương ${formatSalary(0, top(state.best), true).toLowerCase()}`
                            : ', lương thỏa thuận'}
                        , khớp <strong>{state.percent}%</strong> kỹ năng với hồ sơ.
                    </p>
                    <Link className={p.suggestMore} to={`/job?skills=${state.skillIds.join(',')}`}>
                        Khám phá các việc làm này <PiArrowRight aria-hidden="true" />
                    </Link>
                </>
            )}
        </section>
    );
};

/** Connect the account to the Telegram bot; hidden while the server has no bot configured. */
export const TelegramCard = ({ alertOn, headline }: { alertOn: boolean; headline?: string | null }) => {
    const [status, setStatus] = useState<{ enabled: boolean; linked: boolean } | null>(null);
    const [url, setUrl] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const refresh = async () => {
        try {
            const res = await callFetchTelegram();
            if (res.data) setStatus(res.data);
            return res.data?.linked ?? false;
        } catch {
            return false;
        }
    };
    useEffect(() => {
        refresh();
    }, []);

    // after the bot link is opened, notice the Start press without a reload (checks for 3 minutes)
    useEffect(() => {
        if (!url) return;
        let tries = 0;
        const timer = window.setInterval(async () => {
            tries += 1;
            if ((await refresh()) || tries >= 45) {
                window.clearInterval(timer);
                setUrl(null);
            }
        }, 4000);
        return () => window.clearInterval(timer);
    }, [url]);

    if (!status?.enabled) return null;

    const connect = async () => {
        setBusy(true);
        try {
            const res = await callLinkTelegram();
            if (!res.data) throw new Error();
            setUrl(res.data.url);
        } catch {
            message.error('Chưa tạo được liên kết Telegram. Vui lòng thử lại.');
        } finally {
            setBusy(false);
        }
    };
    const disconnect = async () => {
        const res = await callUnlinkTelegram();
        if (+res.statusCode === 200) {
            setStatus({ ...status, linked: false });
            message.success('Đã ngắt kết nối Telegram.');
        }
    };

    return (
        <section className={p.telegram}>
            <PiBell className={p.telegramMark} aria-hidden="true" />
            <h2>
                {status.linked
                    ? 'Đã kết nối Telegram'
                    : `Nhận việc làm ${headline ? `${headline} ` : 'mới '}qua Telegram`}
            </h2>
            {status.linked ? (
                <>
                    <p>
                        Bot gửi việc làm mới vào Telegram cùng lúc với email.
                        {!alertOn && ' Bật "Thông báo việc làm" ở trên để bot bắt đầu gửi.'}
                    </p>
                    <Popconfirm
                        title="Ngắt kết nối Telegram?"
                        description="Bot sẽ thôi gửi việc làm vào Telegram. Email vẫn gửi như cũ."
                        okText="Ngắt kết nối"
                        cancelText="Giữ lại"
                        onConfirm={disconnect}
                    >
                        <button type="button">Ngắt kết nối</button>
                    </Popconfirm>
                </>
            ) : url ? (
                <>
                    <p>Bấm Start trong Telegram. Trang này tự cập nhật khi kết nối xong.</p>
                    <a href={url} target="_blank" rel="noopener noreferrer">
                        <PiTelegramLogo aria-hidden="true" /> Mở Telegram
                    </a>
                </>
            ) : (
                <>
                    <p>
                        Bot gửi việc làm mới phù hợp cùng lúc với email, theo kỹ năng, khu vực và mức lương bạn chọn.
                        Không bị trôi email.
                    </p>
                    <button type="button" onClick={connect} disabled={busy}>
                        <PiTelegramLogo aria-hidden="true" /> Kết nối Telegram Bot
                    </button>
                </>
            )}
        </section>
    );
};
