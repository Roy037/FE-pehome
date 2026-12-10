import { CSSProperties, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Select } from 'antd';
import CountUp from '@/components/share/count-up';
import {
    Briefcase as PiBriefcase,
    Calculator as PiCalculator,
    Megaphone as PiMegaphone,
    Quotes as PiQuotes,
} from '@phosphor-icons/react';
import {
    ArrowRightOutlined,
    ArrowUpOutlined,
    ClockCircleOutlined,
    DownOutlined,
    EnvironmentOutlined,
    StarFilled,
    FileDoneOutlined,
    FileSearchOutlined,
    MailOutlined,
    PlusOutlined,
    ReloadOutlined,
    SearchOutlined,
    UserAddOutlined,
} from '@ant-design/icons';
import { callFetchAllSkill, callFetchCompany, callFetchJob } from '@/config/api';
import { useRequest } from '@/config/use-request';
import {
    EMPLOYMENT_TYPE_LIST,
    companyPath,
    formatSalary,
    getCityName,
    isNegotiable,
    jobPath,
    labelOf,
    openJobsFilter,
} from '@/config/utils';
import { useAppSelector } from '@/redux/hooks';
import { IJob } from '@/types/backend';
import Carousel from '@/components/client/carousel';
import Coverflow from '@/components/client/coverflow';
import CompanyLogo from '@/components/client/card/company-logo';
import { JobCard } from '@/components/client/card/job.card';
import { JobByEmail, useOpenAccount } from '@/components/client/account.tabs';
import { AuthLink, useAuthClick, useAuthModal } from '@/components/client/auth';
import { AssetImage, RotatingBadge, Sparkle, StatePanel } from '@/components/client/decor';
import { ASSETS } from '@/config/assets';
import { reducedMotion, useReducedMotion } from '@/config/motion';
import { GLIDE, gsap, ScrollTrigger, SplitText, useGSAP } from '@/config/gsap';
import { headerHeight, magnet, TextRotate, useVelocityTrack, useWordReveal } from '@/components/client/motion';
import { SparkleField, usePointerDepth } from '@/components/client/hero-effects';
import ui from '@/styles/client.module.scss';
import s from '@/styles/home.module.scss';

const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();

const fetchHeroJobs = (salaryField: 'salary' | 'salaryMax') => {
    const query = new URLSearchParams({
        page: '1',
        size: '2',
        filter: `${openJobsFilter()} and company.approved : true and (salary > 0 or salaryMax > 0)`,
    });
    query.append('sort', `${salaryField},desc`);
    query.append('sort', `${salaryField === 'salary' ? 'salaryMax' : 'salary'},desc`);
    query.append('sort', 'createdAt,desc');
    query.append('sort', 'id,desc');
    return callFetchJob(query.toString());
};

const featuredArticles = [
    {
        title: 'Kỹ năng nghề nghiệp nào được chú trọng trong năm 2026?',
        summary:
            'Job Skills Report 2026 tổng hợp xu hướng học tập và những kỹ năng đang định hình công việc trong thời đại AI.',
        category: 'Học tập & phát triển',
        source: 'Coursera',
        period: '21/01/2026',
        href: 'https://blog.coursera.org/introducing-courseras-job-skills-report-2026-the-most-critical-skills-the-worlds-learners-need-this-year/',
        image: 'https://blog.coursera.org/wp-content/uploads/2026/03/BC-5401-PR-Comms-JSR-2026_blog-header_1500x680-1.png',
    },
    {
        title: 'Những nghề tăng trưởng nhanh nhất đến năm 2030',
        summary: 'Future of Jobs 2025 phân tích các nhóm nghề tăng trưởng và sự dịch chuyển của thị trường lao động.',
        category: 'Xu hướng nghề nghiệp',
        source: 'World Economic Forum',
        period: 'Báo cáo 2025',
        href: 'https://www.weforum.org/publications/the-future-of-jobs-report-2025/in-full/2-jobs-outlook/',
        image: '/images/detail-banner.webp',
    },
    {
        title: 'Những kỹ năng cần chuẩn bị cho chặng đường tiếp theo',
        summary: 'AI, dữ liệu lớn và tư duy phân tích nằm trong những nhóm kỹ năng được doanh nghiệp chú trọng.',
        category: 'Phát triển kỹ năng',
        source: 'World Economic Forum',
        period: 'Báo cáo 2025',
        href: 'https://www.weforum.org/publications/the-future-of-jobs-report-2025/in-full/3-skills-outlook/',
        image: '/images/career-workspace.webp',
    },
];

const guides = [
    {
        title: 'Viết CV đúng trọng tâm',
        short: 'Chọn lọc kinh nghiệm liên quan tới vị trí bạn nhắm tới.',
        body: 'Nhà tuyển dụng thường chỉ dành vài chục giây cho lần đọc đầu tiên. Hãy đặt kinh nghiệm liên quan nhất lên đầu, mô tả kết quả bằng con số cụ thể và điều chỉnh phần kỹ năng theo từng tin tuyển dụng. Lưu CV dưới dạng PDF để giữ nguyên định dạng khi gửi.',
    },
    {
        title: 'Tìm việc thông minh hơn',
        short: 'Lọc theo kỹ năng, mức lương và hình thức làm việc.',
        body: 'Bắt đầu từ kỹ năng bạn giỏi nhất rồi thu hẹp theo địa điểm, cấp bậc và hình thức làm việc. Lưu lại những vị trí đáng cân nhắc để so sánh sau, và đăng ký nhận thông tin việc làm theo kỹ năng để không bỏ lỡ cơ hội mới.',
    },
    {
        title: 'Tìm hiểu kỹ nhà tuyển dụng',
        short: 'Đọc hồ sơ công ty và đánh giá từ ứng viên khác.',
        body: 'Trước khi ứng tuyển, hãy đọc phần giới thiệu công ty, xem các vị trí họ đang tuyển và tham khảo đánh giá của cộng đồng. Hiểu sản phẩm và văn hóa làm việc giúp bạn viết thư ứng tuyển thuyết phục và biết mình có thật sự phù hợp.',
    },
    {
        title: 'Chuẩn bị cho buổi phỏng vấn',
        short: 'Kể câu chuyện của bạn theo cấu trúc rõ ràng.',
        body: 'Chuẩn bị 3–4 câu chuyện thể hiện năng lực theo cấu trúc Tình huống – Nhiệm vụ – Hành động – Kết quả. Luyện nói thành tiếng, tìm hiểu người phỏng vấn nếu có thể, và chuẩn bị sẵn câu hỏi về công việc, đội ngũ và lộ trình phát triển.',
    },
];

const faqs = [
    {
        q: 'Làm thế nào để ứng tuyển một công việc?',
        a: 'Mở trang chi tiết việc làm và chọn “Ứng tuyển ngay”. Tải CV lên (PDF, Word hoặc ảnh, tối đa 5 MB) hoặc dán liên kết Google Drive, Dropbox, OneDrive, có thể kèm thư xin việc, rồi gửi hồ sơ. Bạn cần đăng nhập để ứng tuyển.',
    },
    {
        q: 'Tôi theo dõi hồ sơ đã gửi ở đâu?',
        a: 'Chọn ảnh đại diện ở góc phải, sau đó chọn “Hồ sơ & ứng tuyển”. Trạng thái hồ sơ (đang chờ, đang xem xét, được chấp nhận, chưa phù hợp) được cập nhật khi nhà tuyển dụng xử lý.',
    },
    {
        q: 'Làm sao để lưu việc làm yêu thích?',
        a: 'Nhấn biểu tượng dấu trang trên thẻ việc làm hoặc trên trang chi tiết. Danh sách việc làm đã lưu nằm ở biểu tượng dấu trang trên thanh điều hướng.',
    },
    {
        q: 'Làm thế nào để nhận việc làm mới qua email?',
        a: 'Vào “Hồ sơ & ứng tuyển” → “Nhận việc làm qua email” và chọn những kỹ năng bạn quan tâm. Bạn có thể cập nhật danh sách kỹ năng bất cứ lúc nào.',
    },
    {
        q: 'Đánh giá công ty hoạt động như thế nào?',
        a: 'Mỗi tài khoản có thể viết một đánh giá từ 1 đến 5 sao cho mỗi công ty, và chỉnh sửa hoặc xóa đánh giá của mình bất cứ lúc nào. Đánh giá hiển thị trên trang công ty và trên các tin tuyển dụng của công ty đó.',
    },
];

const testimonials = [
    {
        tag: 'Dễ sử dụng & hiệu quả',
        quote: 'jobhunters giúp tôi lọc việc làm theo kỹ năng rất nhanh, nộp CV chỉ trong vài bước. Giao diện gọn gàng nên việc tìm việc nhẹ nhàng hơn hẳn.',
        name: 'Nguyễn Hoàng Minh',
        role: 'Ứng viên',
        photo: '/images/testimonial-minh.webp',
        zoom: '200%',
        focus: '48% 2%',
    },
    {
        tag: 'Đơn giản & mạnh mẽ',
        quote: 'Lưu việc làm yêu thích và đọc đánh giá công ty trước khi ứng tuyển giúp tôi tự tin hơn khi chọn nơi gửi hồ sơ.',
        name: 'Nguyễn Thái Gia Lu',
        role: 'Ứng viên',
        photo: '/images/testimonial-hu.webp',
        zoom: '170%',
        focus: '52% 11%',
    },
    {
        tag: 'Quy trình tuyển dụng gọn gàng',
        quote: 'Trang quản trị rất dễ dùng: đăng tin, theo dõi hồ sơ và cập nhật trạng thái ứng viên ngay trên một màn hình.',
        name: 'Vũ Tuấn Kiệt',
        role: 'HR tại MoMo',
        photo: '/images/testimonial-kiet.webp',
        zoom: '180%',
        focus: '57% 30%',
    },
];

const steps = [
    { title: 'Tạo tài khoản', icon: <UserAddOutlined />, to: '/register' },
    { title: 'Tìm việc làm', icon: <FileSearchOutlined />, to: '/job' },
    { title: 'Ứng tuyển', icon: <FileDoneOutlined />, to: '/job' },
    { title: 'Bắt đầu làm việc', icon: <PiBriefcase weight="bold" />, to: '/job' },
];

// the rotating word in the hero title; each one matches a filter on the job list
const heroWords = ['cuộc sống', 'kỹ năng', 'thành phố', 'thời gian'];

// pinned scenes need room for the layout they pin
const SCENE_MEDIA = '(min-width: 861px)';

const careerRoad =
    'M-30 155 C65 155 65 45 150 45 C225 45 285 100 300 150 C315 205 350 255 450 255 C545 255 585 205 600 150 C615 95 660 45 750 45 C840 45 885 95 900 150 C915 205 955 255 1050 255 C1145 255 1135 155 1230 155';

const Marquee = ({ items, variant, loopSeconds }: { items: string[]; variant: string; loopSeconds: number }) => {
    const trackRef = useRef<HTMLDivElement>(null);
    const unit = items.length ? Array.from({ length: Math.ceil(10 / items.length) }, () => items).flat() : [];
    useVelocityTrack(trackRef, loopSeconds, [unit.length]);
    if (!unit.length) return null;
    return (
        <div className={`${s.band} ${variant}`} aria-hidden="true">
            <div ref={trackRef} className={s.bandTrack}>
                {[...unit, ...unit].map((item, index) => (
                    <span key={index}>
                        {item}
                        <Sparkle className={s.bandStar} />
                    </span>
                ))}
            </div>
        </div>
    );
};

const HeroFloatCard = ({ job, className }: { job: IJob; className: string }) => {
    const type = labelOf(EMPLOYMENT_TYPE_LIST, job.employmentType);
    return (
        <Link to={jobPath(job)} className={`${s.floatCard} ${className}`}>
            <div className={s.floatHead}>
                <CompanyLogo name={job.company?.name} logo={job.company?.logo} size={36} />
                <div>
                    <strong title={job.name}>{job.name}</strong>
                    <span>{job.company?.name}</span>
                </div>
            </div>
            <div className={s.floatMeta}>
                {type && (
                    <span>
                        <ClockCircleOutlined aria-hidden="true" />
                        {type}
                    </span>
                )}
                <span>
                    <EnvironmentOutlined aria-hidden="true" />
                    {getCityName(job.location)}
                </span>
            </div>
            <strong className={s.floatSalary}>
                {formatSalary(job.salary, job.salaryMax, true)}
                {!isNegotiable(job.salary, job.salaryMax) && <small>/ tháng</small>}
            </strong>
        </Link>
    );
};

const HomePage = () => {
    const navigate = useNavigate();
    const openAccount = useOpenAccount();
    const registerClick = useAuthClick('register');
    const isAuthenticated = useAppSelector(state => state.account.isAuthenticated);
    const [keyword, setKeyword] = useState('');
    const [skill, setSkill] = useState<string>();
    const heroRef = useRef<HTMLElement>(null);
    const reduced = useReducedMotion();
    usePointerDepth(heroRef);
    const [guide, setGuide] = useState(0);
    const metricsRef = useRef<HTMLElement>(null);
    const [metricsVisible, setMetricsVisible] = useState(false);
    const pathSectionRef = useRef<HTMLElement>(null);
    const pathRef = useRef<HTMLDivElement>(null);
    const testimonialsRef = useRef<HTMLElement>(null);
    const [testimonialsIn, setTestimonialsIn] = useState(false);

    useEffect(() => {
        const section = testimonialsRef.current;
        if (!section) return;
        if (reduced || typeof IntersectionObserver === 'undefined') {
            setTestimonialsIn(true);
            return;
        }
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setTestimonialsIn(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.25 },
        );
        observer.observe(section);
        return () => observer.disconnect();
    }, [reduced]);

    useEffect(() => {
        const section = metricsRef.current;
        if (!section) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setMetricsVisible(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.35 },
        );
        observer.observe(section);
        return () => observer.disconnect();
    }, []);

    useWordReveal();

    // Opening: the title rises word by word and the rotating word drops in after the lead.
    useGSAP(
        () => {
            const title = heroRef.current?.querySelector<HTMLElement>('[data-hero-title]');
            if (!title || reducedMotion()) return;
            const [lead, tail] = title.querySelectorAll<HTMLElement>('[data-split]');
            const words = (el: HTMLElement) =>
                SplitText.create(el, { type: 'words', mask: 'words', wordsClass: 'split-word' }).words;
            gsap.timeline({ defaults: { ease: GLIDE, duration: 1.1 }, delay: 0.1 })
                .from(words(lead), { yPercent: 120, stagger: 0.06 })
                .from(title.querySelectorAll('em > span > span > span'), { yPercent: 130, stagger: 0.025 }, 0.3)
                .from(words(tail), { yPercent: 120, stagger: 0.06 }, 0.5);
        },
        { scope: heroRef },
    );

    // Scroll scene: as the hero scrolls away its layers drift apart and a paper plane takes off from
    // the search button. No pin here: the journey below is the one held scene.
    useGSAP(
        () => {
            const hero = heroRef.current;
            if (!hero || reducedMotion()) return;
            const badge = hero.querySelector<HTMLElement>('[data-depth="badge"] > a');
            const stopMagnet = badge ? magnet(badge, { reach: 40, strength: 0.35 }) : undefined;
            gsap.matchMedia().add(SCENE_MEDIA, () => {
                const trail = hero.querySelector<SVGPathElement>('[data-trail]')!;
                const reveal = hero.querySelector<SVGPathElement>('[data-trail-reveal]')!;
                const plane = hero.querySelector<SVGGElement>('[data-plane]')!;
                const button = hero.querySelector<HTMLElement>('form button[type="submit"]')!;
                const route = () => {
                    const box = hero.getBoundingClientRect();
                    const start = button.getBoundingClientRect();
                    const x = start.right - box.left - 28;
                    const y = start.top - box.top + start.height / 2;
                    const d = `M${x} ${y} C${x + 70} ${y - 6} ${x + 110} ${y - 90} ${x + 210} ${y - 160} S${box.width - 160} -10 ${box.width + 80} -100`;
                    trail.setAttribute('d', d);
                    reveal.setAttribute('d', d);
                };
                route();
                ScrollTrigger.addEventListener('refreshInit', route);
                const depth = (name: string) => hero.querySelector(`[data-depth="${name}"]`);
                gsap.timeline({
                    defaults: { ease: 'none' },
                    scrollTrigger: {
                        trigger: hero,
                        start: () => `top ${headerHeight()}px`,
                        end: 'bottom top',
                        scrub: 0.6,
                        invalidateOnRefresh: true,
                    },
                })
                    .to(depth('circle'), { scale: 1.28, autoAlpha: 0.45 }, 0)
                    .to(depth('person'), { y: -34, scale: 1.03 }, 0)
                    .to(depth('top'), { x: -110, y: -70, rotate: -7 }, 0)
                    .to(depth('bottom'), { x: 90, y: 60, rotate: 5 }, 0)
                    .to(depth('badge'), { x: 40, y: 120, rotate: -20 }, 0)
                    .fromTo(plane, { autoAlpha: 0, transformOrigin: '50% 50%' }, { autoAlpha: 1, duration: 0.05 }, 0.02)
                    .to(plane, { motionPath: { path: trail, autoRotate: true }, duration: 0.9 }, 0.02)
                    .fromTo(reveal, { strokeDashoffset: 1 }, { strokeDashoffset: 0, autoRound: false, duration: 0.9 }, 0.02)
                    .to(trail, { autoAlpha: 0, duration: 0.14 }, 0.86);
                return () => ScrollTrigger.removeEventListener('refreshInit', route);
            });
            return stopMagnet;
        },
        { scope: heroRef },
    );

    // Journey: the section holds while the plane flies the road and each stop lights up as it lands.
    useGSAP(
        () => {
            const section = pathSectionRef.current;
            const path = pathRef.current;
            if (!section || !path || reducedMotion()) return;
            const mm = gsap.matchMedia();
            mm.add(SCENE_MEDIA, () => {
                const road = path.querySelector<SVGPathElement>(`.${s.roadSurface}`)!;
                const total = road.getTotalLength();
                // share of the road flown once the plane is above x (the road runs left to right)
                const flownAt = (x: number) => {
                    let low = 0;
                    let high = total;
                    for (let i = 0; i < 20; i++) {
                        const mid = (low + high) / 2;
                        if (road.getPointAtLength(mid).x < x) low = mid;
                        else high = mid;
                    }
                    return low / total;
                };
                const plane = path.querySelector(`.${s.pathPlane}`);
                const tl = gsap
                    .timeline({
                        defaults: { ease: 'none' },
                        scrollTrigger: {
                            trigger: section,
                            // centre the section in the space under the header, never hiding its top
                            start: () => {
                                const free = window.innerHeight - headerHeight() - section.offsetHeight;
                                return `top ${headerHeight() + Math.max(free / 2, -40)}px`;
                            },
                            end: '+=140%',
                            pin: true,
                            scrub: 0.6,
                        },
                    })
                    .fromTo(
                        `.${s.roadReveal}`,
                        { strokeDashoffset: 1 },
                        // the road is 1 unit long (pathLength): keep the in-between values unrounded
                        { strokeDashoffset: 0, autoRound: false, duration: 1 },
                        0,
                    )
                    .fromTo(plane, { autoAlpha: 0, transformOrigin: '50% 50%' }, { autoAlpha: 1, duration: 0.03 }, 0)
                    .to(plane, { motionPath: { path: road, autoRotate: true }, duration: 1 }, 0)
                    .to(plane, { autoAlpha: 0, duration: 0.03 }, 0.97);
                gsap.utils.toArray<HTMLElement>('li', path).forEach((stop, index) => {
                    const number = stop.querySelector<HTMLElement>(`.${s.stepNumber}`)!;
                    const body = stop.querySelector(`.${s.stepBody}`);
                    const lit = getComputedStyle(number).backgroundColor;
                    // the stops sit on the road at x = 150, 450, 750 and 1050
                    const at = flownAt(150 + index * 300);
                    tl.fromTo(
                        number,
                        { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 0.62, backgroundColor: '#fff' },
                        { scale: 1, backgroundColor: lit, duration: 0.06, ease: 'back.out(3)' },
                        at - 0.03,
                    ).fromTo(
                        body,
                        { xPercent: -50, x: 0, y: 18, autoAlpha: 0.4 },
                        { y: 0, autoAlpha: 1, duration: 0.08, ease: 'power2.out' },
                        at,
                    );
                });
            });
            // the stacked mobile layout keeps its CSS drawing, started on the way in
            mm.add('(max-width: 860px)', () => {
                ScrollTrigger.create({
                    trigger: path,
                    start: 'top 70%',
                    once: true,
                    onEnter: () => path.classList.add(s.pathStarted),
                });
                return () => path.classList.remove(s.pathStarted);
            });
        },
        { scope: pathSectionRef },
    );

    const jobs = useRequest(
        () =>
            callFetchJob(
                new URLSearchParams([
                    ['page', '1'],
                    ['size', '100'],
                    ['sort', 'pinnedUntil,desc'],
                    ['sort', 'createdAt,desc'],
                    ['filter', openJobsFilter()],
                ]).toString(),
            ),
        [],
    );
    const weekly = useRequest(
        () =>
            callFetchJob(
                new URLSearchParams({
                    page: '1',
                    size: '1',
                    filter: `${openJobsFilter()} and createdAt > '${weekAgo}'`,
                }).toString(),
            ),
        [],
    );
    const companies = useRequest(
        () => callFetchCompany(`page=1&size=20&sort=createdAt,desc&filter=${encodeURIComponent('approved : true')}`),
        [],
    );
    const skills = useRequest(() => callFetchAllSkill('page=1&size=100&sort=name,asc'), []);
    const highestCeilings = useRequest(() => fetchHeroJobs('salaryMax'), []);
    const highestFloors = useRequest(() => fetchHeroJobs('salary'), []);

    const heroJobs = useMemo(() => {
        const candidates = [...(highestCeilings.data?.result ?? []), ...(highestFloors.data?.result ?? [])];
        return [...new Map(candidates.map(job => [job.id, job])).values()]
            .sort(
                (a, b) =>
                    Math.max(b.salary, b.salaryMax ?? 0) - Math.max(a.salary, a.salaryMax ?? 0) ||
                    b.salary - a.salary ||
                    new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime() ||
                    Number(b.id) - Number(a.id),
            )
            .slice(0, 2);
    }, [highestCeilings.data, highestFloors.data]);

    const jobList = useMemo(() => jobs.data?.result ?? [], [jobs.data]);
    const companyList = companies.data?.result ?? [];
    const categories = useMemo(
        () =>
            (skills.data?.result ?? [])
                .map(skill => ({
                    ...skill,
                    count: jobList.filter(job => job.skills?.some(item => String(item.id) === String(skill.id))).length,
                }))
                .sort((a, b) => b.count - a.count),
        [skills.data, jobList],
    );

    const stats = [
        { label: 'Việc làm đang tuyển', value: jobs.data?.meta.total },
        { label: 'Tin mới trong 7 ngày', value: weekly.data?.meta.total },
        { label: 'Nhà tuyển dụng', value: companies.data?.meta.total },
        { label: 'Danh mục kỹ năng', value: skills.data?.meta.total },
    ];

    const search = (event: FormEvent) => {
        event.preventDefault();
        const params = new URLSearchParams();
        if (keyword.trim()) params.set('q', keyword.trim());
        if (skill) params.set('skills', skill);
        navigate(`/job${params.size ? `?${params}` : ''}`);
    };

    return (
        <>
            <section ref={heroRef} className={s.hero} aria-labelledby="hero-title">
                <SparkleField containerRef={heroRef} />
                <Sparkle className={s.sparkleHero1} emit />
                <Sparkle className={s.sparkleHero2} />
                <svg className={s.heroFlight} aria-hidden="true">
                    <defs>
                        <mask id="hero-trail-reveal" maskUnits="userSpaceOnUse" x="-500" y="-500" width="4000" height="3000">
                            <path className={s.heroTrailReveal} data-trail-reveal pathLength={1} />
                        </mask>
                    </defs>
                    <path className={s.heroTrail} data-trail mask="url(#hero-trail-reveal)" />
                    <g className={s.heroPlane} data-plane>
                        <image href="/favicon.svg" x="-24" y="-24" width="48" height="48" transform="rotate(90)" />
                    </g>
                </svg>
                <div className={`${ui.container} ${s.heroGrid}`}>
                    <div className={s.heroCopy}>
                        <h1 id="hero-title">
                            <span className="sr-only">Tìm công việc hợp với cuộc sống của bạn</span>
                            <span aria-hidden="true" data-hero-title>
                                <span data-split>Tìm công việc hợp với</span>{' '}
                                <span className={s.heroRotate}>
                                    <em>
                                        <TextRotate words={heroWords} />
                                    </em>{' '}
                                    <span data-split>của bạn</span>
                                </span>
                            </span>
                        </h1>
                        <p className="enter" style={{ '--i': 2 } as CSSProperties}>
                            Kết nối với những nhà tuyển dụng phù hợp. Khám phá cơ hội theo kỹ năng, địa điểm và mức
                            lương bạn mong muốn.
                        </p>
                        <form
                            className={`${s.heroSearch} enter`}
                            style={{ '--i': 3 } as CSSProperties}
                            onSubmit={search}
                            role="search"
                        >
                            <SearchOutlined className={s.heroSearchIcon} aria-hidden="true" />
                            <label htmlFor="hero-search" className="sr-only">
                                Vị trí bạn muốn tìm
                            </label>
                            <input
                                id="hero-search"
                                value={keyword}
                                onChange={event => setKeyword(event.target.value)}
                                placeholder="Vị trí hoặc chức danh…"
                                maxLength={120}
                            />
                            <span className={s.heroSearchDivider} aria-hidden="true" />
                            <Select
                                className={s.heroSkill}
                                value={skill}
                                onChange={setSkill}
                                allowClear
                                placeholder="Kỹ năng"
                                aria-label="Kỹ năng"
                                options={(skills.data?.result ?? []).map(item => ({
                                    label: item.name,
                                    value: String(item.id),
                                }))}
                                variant="borderless"
                                popupMatchSelectWidth={220}
                                suffixIcon={<DownOutlined />}
                                showSearch
                                optionFilterProp="label"
                            />
                            <button type="submit" className={ui.btnPrimary}>
                                Tìm kiếm <ArrowRightOutlined aria-hidden="true" />
                            </button>
                        </form>
                        {companyList.length > 0 && (
                            <div className={`${s.proof} enter`} style={{ '--i': 4 } as CSSProperties}>
                                <div className={s.proofLogos} aria-hidden="true">
                                    {companyList.slice(0, 4).map(company => (
                                        <CompanyLogo
                                            key={company.id}
                                            name={company.name}
                                            logo={company.logo}
                                            size={36}
                                        />
                                    ))}
                                </div>
                                <p>
                                    <strong>{companies.data?.meta.total} nhà tuyển dụng</strong> đang tìm ứng viên như
                                    bạn
                                </p>
                            </div>
                        )}
                    </div>
                    <div className={s.heroVisual}>
                        {/* each layer sits in its own wrapper so the scroll scene can move it apart */}
                        <div className={s.depth} data-depth="circle">
                            <span className={s.heroCircle} aria-hidden="true" />
                        </div>
                        <div className={s.depth} data-depth="person">
                            <div className={`${s.heroPerson} enter`} style={{ '--i': 1 } as CSSProperties}>
                                <AssetImage
                                    asset={ASSETS.hero}
                                    alt="Một người trẻ tự tin bắt đầu hành trình sự nghiệp mới"
                                    width="886"
                                    height="1080"
                                />
                            </div>
                        </div>
                        <div className={s.depth} data-depth="top">
                            {heroJobs[0] && <HeroFloatCard job={heroJobs[0]} className={s.floatTop} />}
                        </div>
                        <div className={s.depth} data-depth="bottom">
                            {heroJobs[1] && (
                                <HeroFloatCard job={heroJobs[1]} className={`${s.floatBottom} ${s.floatGlass}`} />
                            )}
                        </div>
                        <div className={s.depth} data-depth="badge">
                            <RotatingBadge
                                glass
                                text="Bắt đầu ngay ✦ Bắt đầu ngay ✦ "
                                to={isAuthenticated ? '/job' : '/register'}
                                onClick={isAuthenticated ? undefined : registerClick}
                                label="Bắt đầu tìm việc"
                                className={s.heroBadge}
                            />
                        </div>
                    </div>
                </div>
            </section>

            <div className={s.bands}>
                <Marquee
                    items={(skills.data?.result ?? []).map(skill => skill.name ?? '')}
                    variant={s.bandBack}
                    loopSeconds={-45}
                />
                <Marquee items={companyList.map(company => company.name ?? '')} variant={s.bandFront} loopSeconds={32} />
            </div>

            {companyList.length > 0 && (
                <section className={s.logoStrip} aria-labelledby="logos-title">
                    <p id="logos-title">
                        Được tin chọn bởi <strong>{companies.data?.meta.total} nhà tuyển dụng</strong> trong và ngoài
                        nước
                    </p>
                    <div className={s.logoViewport}>
                        <div className={s.logoTrack}>
                            {[...companyList, ...companyList].map((company, index) => {
                                const copy = index >= companyList.length;
                                return (
                                    <Link
                                        key={`${company.id}-${index}`}
                                        to={companyPath(company)}
                                        className={s.logoItem}
                                        aria-hidden={copy || undefined}
                                        tabIndex={copy ? -1 : undefined}
                                    >
                                        <CompanyLogo name={company.name} logo={company.logo} size={40} />
                                        <span>{company.name}</span>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                </section>
            )}

            <section className={`${ui.container} ${s.section}`} aria-labelledby="category-title">
                <div className={ui.sectionHead}>
                    <span className={ui.eyebrow}>Danh mục</span>
                    <h2 id="category-title" data-words>Khám phá việc làm theo danh mục</h2>
                    <p>Chọn kỹ năng bạn thế mạnh để xem những vị trí phù hợp nhất.</p>
                </div>
                {skills.loading || jobs.loading ? (
                    <div className={s.skeletonRow} aria-busy="true" aria-label="Đang tải danh mục" />
                ) : skills.error ? (
                    <StatePanel
                        icon={<ReloadOutlined />}
                        title="Chưa tải được danh mục"
                        action={
                            <button className={ui.btnOutline} onClick={skills.retry}>
                                Thử lại
                            </button>
                        }
                    />
                ) : (
                    <Carousel label="Danh mục việc làm" autoPlay={4500} className={`${s.categoryCarousel} reveal`}>
                        {categories.map(category => (
                            <Link key={category.id} to={`/job?skills=${category.id}`} className={s.categoryCard}>
                                <h3>{category.name}</h3>
                                <p>{category.count} việc làm đang tuyển</p>
                                <span className={s.categoryArrow} aria-hidden="true">
                                    <ArrowUpOutlined rotate={45} />
                                </span>
                            </Link>
                        ))}
                    </Carousel>
                )}
            </section>

            <div className={s.wordMarquee} aria-hidden="true">
                {[0, 1].map(row => (
                    <div key={row} className={`${s.wordRow} ${row ? s.wordRowReverse : ''}`}>
                        <div className={s.wordTrack}>
                            {Array.from({ length: 4 }, (_, index) => (
                                <span key={index}>
                                    <b className={row ? s.wordOutline : undefined}>Tìm công việc phù hợp hôm nay</b>
                                    <b className={row ? undefined : s.wordOutline}>Bắt đầu hành trình sự nghiệp</b>
                                </span>
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            <section className={`${ui.container} ${s.section}`} aria-labelledby="featured-title">
                <div className={ui.sectionHead}>
                    <span className={ui.eyebrow}>Việc làm mới</span>
                    <h2 id="featured-title" data-words>Việc làm nổi bật mới nhất</h2>
                    <p>Những vị trí vừa được nhà tuyển dụng đăng tải trên jobhunters.</p>
                </div>
                {jobs.loading ? (
                    <div className={s.skeletonRow} aria-busy="true" aria-label="Đang tải việc làm" />
                ) : jobs.error ? (
                    <StatePanel
                        icon={<ReloadOutlined />}
                        title="Chưa tải được việc làm"
                        text="Vui lòng kiểm tra kết nối và thử lại."
                        action={
                            <button className={ui.btnOutline} onClick={jobs.retry}>
                                Thử lại
                            </button>
                        }
                    />
                ) : jobList.length === 0 ? (
                    <StatePanel
                        icon={<SearchOutlined />}
                        title="Cơ hội mới sẽ sớm có mặt"
                        text="Hiện chưa có vị trí đang tuyển. Hãy quay lại sau nhé."
                    />
                ) : (
                    <Coverflow
                        items={jobList.slice(0, 8)}
                        label="Việc làm nổi bật"
                        itemLabel={job => `${job.name} – ${job.company?.name ?? ''}`}
                        className="reveal"
                        render={(job, active) => <JobCard job={job} featured={active} />}
                    />
                )}
                <div className={s.centerAction}>
                    <Link to="/job" className={ui.btnOutline}>
                        Xem thêm việc làm <ArrowRightOutlined />
                    </Link>
                </div>
            </section>

            <section ref={metricsRef} className={s.metrics} aria-labelledby="metrics-title">
                <h2 id="metrics-title" data-words>Những con số biết nói</h2>
                <dl>
                    {stats.map(stat => (
                        <div key={stat.label}>
                            <dt>{stat.label}</dt>
                            <dd aria-label={stat.value === undefined ? undefined : String(stat.value)}>
                                <span aria-hidden="true">
                                    {stat.value === undefined ? (
                                        '—'
                                    ) : metricsVisible ? (
                                        <CountUp
                                            start={0}
                                            end={stat.value}
                                            duration={reduced ? 0 : 2.2}
                                            separator="."
                                        />
                                    ) : (
                                        '0'
                                    )}
                                </span>
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>

            <section className={`${ui.container} ${s.section}`} aria-labelledby="features-title">
                <div className={s.featuresHead}>
                    <div>
                        <span className={ui.eyebrow}>Tính năng</span>
                        <h2 id="features-title" data-words>Những tính năng giúp bạn tìm việc hiệu quả hơn</h2>
                    </div>
                    <svg className={s.flightPath} viewBox="0 0 260 100" aria-hidden="true">
                        <path
                            d="M4 90C60 96 110 24 198 37"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeDasharray="1 9"
                        />
                        <g transform="translate(214 38) rotate(82) scale(.62) translate(-26 -32)">
                            <path d="M7 49 36 4 49 59 28 44Z" fill="#E3763C" />
                            <path d="M7 49 28 40 36 4Z" fill="#FFA66D" />
                            <path d="M28 40 26 53 35 46Z" fill="#AC4920" />
                            <path
                                d="M28 40 36 4"
                                fill="none"
                                stroke="#FFF2E8"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                            />
                        </g>
                    </svg>
                </div>
                <div className={s.bento}>
                    <article className={`${s.feature} reveal`}>
                        <div className={s.mock} aria-hidden="true">
                            <div className={s.mockJob}>
                                <span className={s.mockLogo}>
                                    <PiMegaphone weight="bold" />
                                </span>
                                <div>
                                    <strong>Chuyên viên Marketing</strong>
                                    <small>Toàn thời gian · Linh hoạt</small>
                                </div>
                                <i className={s.mockBookmark} />
                            </div>
                            <div className={`${s.mockJob} ${s.mockJobBack}`}>
                                <span className={s.mockLogo}>
                                    <PiCalculator weight="bold" />
                                </span>
                                <div>
                                    <strong>Kế toán tổng hợp</strong>
                                    <small>Toàn thời gian · Tại văn phòng</small>
                                </div>
                                <i className={s.mockBookmark} />
                            </div>
                            <span className={s.mockBar} />
                            <span className={`${s.mockBar} ${s.mockBarShort}`} />
                        </div>
                        <h3>Lưu việc làm yêu thích</h3>
                        <p>Đánh dấu những vị trí bạn quan tâm, so sánh và quay lại ứng tuyển bất cứ lúc nào.</p>
                        <Link to="/job" className={s.featureLink}>
                            Khám phá việc làm <ArrowUpOutlined rotate={45} />
                        </Link>
                    </article>
                    <div className={s.featureStack}>
                        <article
                            className={`${s.feature} ${s.featurePlain} reveal`}
                            style={{ '--i': 1 } as CSSProperties}
                        >
                            <h3>Đánh giá công ty minh bạch</h3>
                            <p>Đọc trải nghiệm thật từ cộng đồng và chia sẻ đánh giá của bạn để giúp người đi sau.</p>
                            <Link to="/company" className={s.featureLink}>
                                Xem đánh giá <ArrowUpOutlined rotate={45} />
                            </Link>
                        </article>
                        <article className={`${s.feature} reveal`} style={{ '--i': 2 } as CSSProperties}>
                            <div className={`${s.mock} ${s.mockReview}`} aria-hidden="true">
                                <div className={s.mockReviewer}>
                                    <img src="/images/nguyen-nam.webp" alt="" width="40" height="40" />
                                    <div>
                                        <strong>Nguyễn Nam</strong>
                                        <small>
                                            <StarFilled />
                                            <StarFilled />
                                            <StarFilled />
                                            <StarFilled />
                                            <StarFilled />
                                        </small>
                                    </div>
                                </div>
                                <div className={s.mockBars}>
                                    {[88, 64, 30].map(width => (
                                        <span key={width}>
                                            <i style={{ width: `${width}%` }} />
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </article>
                    </div>
                    <article className={`${s.feature} reveal`} style={{ '--i': 3 } as CSSProperties}>
                        <div className={s.mock} aria-hidden="true">
                            <div className={s.mockSteps}>
                                <span>1</span>Hồ sơ
                                <i />
                                <span className={s.mockStepActive}>2</span>
                                <b>CV</b>
                            </div>
                            <div className={s.mockFile}>
                                <em>PDF</em>CV_NguyenNam.pdf
                            </div>
                            <div className={`${s.mockFile} ${s.mockFileSub}`}>
                                <em>PDF</em>CV_English.pdf
                            </div>
                            <span className={`${s.mockBar} ${s.mockBarShort}`} />
                        </div>
                        <h3>Ứng tuyển nhanh chóng</h3>
                        <p>
                            Tải CV một lần và gửi hồ sơ trong vài giây. Theo dõi trạng thái ngay trong tài khoản của
                            bạn.
                        </p>
                        <AuthLink mode="register" className={s.featureLink}>
                            Tạo tài khoản <ArrowUpOutlined rotate={45} />
                        </AuthLink>
                    </article>
                </div>
            </section>

            <section ref={pathSectionRef} className={`${ui.container} ${s.section}`} aria-labelledby="path-title">
                <div className={ui.sectionHead}>
                    <span className={ui.eyebrow}>Quy trình</span>
                    <h2 id="path-title" data-words>
                        Hành trình đến công việc mơ ước
                    </h2>
                    <p>
                        Quy trình đơn giản giúp bạn đi từ tạo hồ sơ đến ngày đầu tiên đi làm, jobhunters đồng hành ở
                        từng bước.
                    </p>
                </div>
                <div ref={pathRef} className={s.path}>
                    <svg className={s.pathLine} viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">
                        <defs>
                            <mask
                                id="career-road-reveal"
                                maskUnits="userSpaceOnUse"
                                x="-32"
                                y="0"
                                width="1264"
                                height="300"
                            >
                                <path className={s.roadReveal} d={careerRoad} pathLength={1} />
                            </mask>
                        </defs>
                        <path className={s.roadSurface} d={careerRoad} />
                        <path className={s.roadMarkings} d={careerRoad} mask="url(#career-road-reveal)" />
                        <g className={s.pathPlane}>
                            <image href="/favicon.svg" x="-18" y="-18" width="36" height="36" transform="rotate(90)" />
                        </g>
                    </svg>
                    <ol>
                        {steps.map((step, index) => (
                            <li
                                key={step.title}
                                className={index % 2 ? s.stepLow : s.stepHigh}
                                style={{ '--i': index } as CSSProperties}
                            >
                                <span className={s.stepNumber}>{index + 1}</span>
                                <Link
                                    to={step.to}
                                    className={s.stepBody}
                                    onClick={step.to === '/register' ? registerClick : undefined}
                                >
                                    <span className={s.stepIcon} aria-hidden="true">
                                        {step.icon}
                                    </span>
                                    <strong>{step.title}</strong>
                                </Link>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <section
                ref={testimonialsRef}
                className={`${s.testimonials} ${testimonialsIn ? s.testimonialsIn : ''}`}
                aria-labelledby="testimonials-title"
            >
                <div className={ui.container}>
                    <div className={ui.sectionHead}>
                        <span className={ui.eyebrow}>Cảm nhận</span>
                        <h2 id="testimonials-title" data-words>Cảm nhận từ ứng viên &amp; nhà tuyển dụng</h2>
                    </div>
                    <div className={s.testimonialGrid}>
                        {testimonials.map((item, index) => (
                            <figure key={item.name} className={s.testimonial} style={{ '--i': index } as CSSProperties}>
                                <span className={s.testimonialTag}>{item.tag}</span>
                                <blockquote>
                                    <p>“{item.quote}”</p>
                                </blockquote>
                                <figcaption>
                                    <span
                                        role="img"
                                        aria-label={`Ảnh của ${item.name}`}
                                        className={s.testimonialAvatar}
                                        style={{
                                            backgroundImage: `url(${item.photo})`,
                                            backgroundSize: item.zoom,
                                            backgroundPosition: item.focus,
                                        }}
                                    />
                                    <strong>{item.name}</strong>
                                    <span>{item.role}</span>
                                </figcaption>
                            </figure>
                        ))}
                    </div>
                </div>
                <AssetImage
                    asset={ASSETS.testimonialCandidate}
                    className={`${s.testimonialArt} ${s.testimonialArtLeft}`}
                    loading="lazy"
                />
                <AssetImage
                    asset={ASSETS.testimonialEmployer}
                    className={`${s.testimonialArt} ${s.testimonialArtRight}`}
                    loading="lazy"
                />
            </section>

            <section className={s.guide} id="career-guide" aria-labelledby="guide-title">
                <div className={ui.container}>
                    <div className={ui.sectionHead}>
                        <span className={ui.eyebrow}>Cẩm nang</span>
                        <h2 id="guide-title" data-words>Cẩm nang nghề nghiệp</h2>
                        <p>Những lời khuyên thiết thực từ đội ngũ jobhunters cho từng chặng tìm việc.</p>
                    </div>
                    <div className={`${s.guideGrid} reveal`}>
                        <div
                            className={s.guideTabs}
                            role="tablist"
                            aria-label="Chủ đề cẩm nang"
                            aria-orientation="vertical"
                        >
                            {guides.map((item, index) => (
                                <button
                                    key={item.title}
                                    type="button"
                                    role="tab"
                                    id={`guide-tab-${index}`}
                                    aria-controls="guide-panel"
                                    aria-selected={guide === index}
                                    tabIndex={guide === index ? 0 : -1}
                                    onClick={() => setGuide(index)}
                                    onKeyDown={event => {
                                        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                                            event.preventDefault();
                                            const next =
                                                (index + (event.key === 'ArrowDown' ? 1 : guides.length - 1)) %
                                                guides.length;
                                            setGuide(next);
                                            document.getElementById(`guide-tab-${next}`)?.focus();
                                        }
                                    }}
                                >
                                    <PiQuotes weight="fill" className={s.guideQuote} aria-hidden="true" />
                                    <span>
                                        <strong>{item.title}</strong>
                                        <span>{item.short}</span>
                                    </span>
                                    <span className={s.guideIndex}>0{index + 1}</span>
                                </button>
                            ))}
                        </div>
                        <article
                            key={guide}
                            className={s.guidePanel}
                            role="tabpanel"
                            id="guide-panel"
                            aria-labelledby={`guide-tab-${guide}`}
                        >
                            <PiQuotes weight="fill" className={s.guidePanelQuote} aria-hidden="true" />
                            <h3>{guides[guide].title}</h3>
                            <p>{guides[guide].body}</p>
                            <footer>
                                <img src="/favicon.svg" alt="" width="40" height="40" />
                                <div>
                                    <strong>Đội ngũ jobhunters</strong>
                                    <span>Cẩm nang nghề nghiệp</span>
                                </div>
                            </footer>
                        </article>
                    </div>
                </div>
            </section>

            <section className={`${ui.container} ${s.section} ${s.faq}`} id="faq" aria-labelledby="faq-title">
                <div className={s.faqIntro}>
                    <span className={ui.eyebrow}>Hỏi đáp</span>
                    <h2 id="faq-title" data-words>Câu hỏi thường gặp</h2>
                    <p>Những thắc mắc phổ biến khi tìm việc và ứng tuyển trên jobhunters.</p>
                    <div className={s.faqBlob} aria-hidden="true">
                        <AssetImage asset={ASSETS.blob} />
                    </div>
                    <div className={s.faqCard}>
                        <h3>Sẵn sàng bắt đầu?</h3>
                        <p>
                            {isAuthenticated
                                ? 'Theo dõi hồ sơ đã gửi và việc làm đã lưu của bạn.'
                                : 'Tạo tài khoản miễn phí để ứng tuyển và lưu việc làm yêu thích.'}
                        </p>
                        {isAuthenticated ? (
                            <button
                                type="button"
                                className={ui.btnPrimarySm}
                                onClick={() => openAccount('user-resume')}
                            >
                                Xem hồ sơ của tôi
                            </button>
                        ) : (
                            <AuthLink mode="register" className={ui.btnPrimarySm}>
                                Tạo tài khoản
                            </AuthLink>
                        )}
                    </div>
                </div>
                <div className={s.faqList}>
                    {faqs.map((item, index) => (
                        <details
                            key={item.q}
                            className={`${s.faqItem} reveal`}
                            style={{ '--i': index } as CSSProperties}
                            open={index === 0}
                        >
                            <summary>
                                {item.q}
                                <span className={s.faqIcon} aria-hidden="true">
                                    <PlusOutlined />
                                </span>
                            </summary>
                            <p>{item.a}</p>
                        </details>
                    ))}
                </div>
            </section>

            <section
                className={`${ui.container} ${s.section} ${s.articles}`}
                id="featured-articles"
                aria-labelledby="articles-title"
            >
                <Carousel
                    label="Bài viết nổi bật về thị trường việc làm"
                    className={s.articleCarousel}
                    intro={
                        <div className={s.articlesIntro}>
                            <span className={ui.eyebrow}>Góc nhìn nghề nghiệp</span>
                            <h2 id="articles-title" data-words>Bài viết đáng đọc cho sự nghiệp của bạn</h2>
                            <p>
                                {featuredArticles.length} bài tuyển chọn về thị trường việc làm, kỹ năng và phát triển
                                sự nghiệp.
                            </p>
                        </div>
                    }
                >
                    {featuredArticles.map(article => (
                        <article
                            key={article.href}
                            className={s.articleCard}
                            style={{ '--article-cover': `url("${article.image}")` } as CSSProperties}
                        >
                            <AssetImage
                                asset={{ src: article.image, fallback: '/images/career-workspace.webp' }}
                                className={s.articlePhoto}
                                loading="lazy"
                            />
                            <div className={s.articleBody}>
                                <span className={s.articleCategory}>{article.category}</span>
                                <h3>
                                    <a
                                        className={ui.stretchedLink}
                                        href={article.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`${article.title} (mở tab mới)`}
                                    >
                                        {article.title}
                                    </a>
                                </h3>
                                <p>{article.summary}</p>
                                <span className={s.articleSource}>
                                    {article.source} · {article.period}
                                </span>
                                <span className={s.articleCta} aria-hidden="true">
                                    Đọc bài viết <ArrowUpOutlined rotate={45} />
                                </span>
                            </div>
                        </article>
                    ))}
                </Carousel>
            </section>

            <section className={s.newsletterWrap} id="newsletter" aria-labelledby="newsletter-title">
                <AssetImage asset={ASSETS.newsletterLeft} className={s.newsIllustrationLeft} loading="lazy" />
                <AssetImage asset={ASSETS.newsletterRight} className={s.newsIllustrationRight} loading="lazy" />
                <div className={`${ui.container} ${s.newsletter}`}>
                    <div className={s.newsletterPhoto}>
                        <AssetImage asset={ASSETS.newsletter} loading="lazy" />
                    </div>
                    <div className={s.newsletterBody}>
                        <span className={s.newsletterEyebrow}>
                            <MailOutlined /> Bản tin việc làm
                        </span>
                        <h2 id="newsletter-title" data-words>Không bỏ lỡ công việc phù hợp</h2>
                        <p>Chọn kỹ năng bạn quan tâm để nhận thông tin về những vị trí mới phù hợp với bạn.</p>
                        {isAuthenticated ? <JobByEmail compact /> : <NewsletterGuest />}
                    </div>
                </div>
            </section>
        </>
    );
};

const NewsletterGuest = () => {
    const openAuth = useAuthModal();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    return (
        <form
            className={s.newsletterForm}
            onSubmit={event => {
                event.preventDefault();
                openAuth('register', { name: name.trim(), email: email.trim() });
            }}
        >
            <label htmlFor="news-name" className="sr-only">
                Họ và tên
            </label>
            <input
                id="news-name"
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder="Họ và tên"
                autoComplete="name"
                required
            />
            <label htmlFor="news-email" className="sr-only">
                Email
            </label>
            <input
                id="news-email"
                type="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="Email của bạn"
                autoComplete="email"
                required
            />
            <button type="submit" className={ui.btnPrimary}>
                Đăng ký nhận tin
            </button>
            <small>Bạn sẽ tạo tài khoản miễn phí để chọn kỹ năng nhận tin.</small>
        </form>
    );
};

export default HomePage;
