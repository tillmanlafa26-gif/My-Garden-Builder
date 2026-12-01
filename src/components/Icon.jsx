const ICONS = {
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    plus: <path d="M12 4v16M4 12h16" />,
    user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2Z" /></>,
    camera: <><path d="M3 7h4l2-3h6l2 3h4v14H3Z" /><circle cx="12" cy="13" r="4" /></>,
    droplet: <path d="M12 3c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12Z" />,

    home: (
        <>
            <path d="M3 11.5 12 4l9 7.5" />
            <path d="M5.5 10.5V20h13v-9.5" />
            <path d="M9.5 20v-5.5h5V20" />
        </>
    ),
    garden: (
        <>
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M8 4v16M16 4v16M3 12h18" />
            <path d="M12 9c0-2 1.4-3.4 3.5-3.5C15.4 7.6 14 9 12 9Z" />
            <path d="M12 9c0-1.8-1.2-3-3-3.1.1 1.8 1.2 3 3 3.1Z" />
        </>
    ),
    leaf: (
        <>
            <path d="M20 4C12.5 4 6 7 5 13c-.7 4.1 2.6 7 6.4 6.2C17.6 17.9 20 11 20 4Z" />
            <path d="M5 20c2-5 5.5-8.5 11-11" />
        </>
    ),
    calendar: (
        <>
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M7 3v4M17 3v4M3 10h18" />
            <path d="M8 14h2M14 14h2M8 18h2M14 18h2" />
        </>
    ),
    journal: (
        <>
            <path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v17H7.5A2.5 2.5 0 0 0 5 21.5Z" />
            <path d="M5 4.5v17M9 7h7M9 11h7M9 15h4" />
        </>
    ),
    settings: (
        <>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" />
        </>
    ),
    close: (
        <>
            <path d="M6 6l12 12M18 6 6 18" />
        </>
    ),
    sun: (
        <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </>
    ),
    moon: (
        <path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 9 9 0 1 0 20.5 15.5Z" />
    ),
    menu: (
        <>
            <path d="M4 7h16M4 12h16M4 17h16" />
        </>
    ),
    toolbox: (
        <>
            <rect x="3" y="8" width="18" height="12" rx="2" />
            <path d="M8 8V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V8M3 13h18M10 12v2h4v-2" />
        </>
    ),
    sprout: (
        <>
            <path d="M12 21v-9" />
            <path d="M12 12c0-4.2-2.8-6.7-7-7 .2 4.1 2.8 6.7 7 7Z" />
            <path d="M12 14c0-4.2 2.8-6.7 7-7-.2 4.1-2.8 6.7-7 7Z" />
        </>
    ),
    book: (
        <>
            <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5Z" />
            <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5Z" />
        </>
    ),
    database: (
        <>
            <ellipse cx="12" cy="5" rx="8" ry="3" />
            <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
            <path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
        </>
    ),
    rotate: (
        <>
            <path d="M4 10a8 8 0 1 1 2.3 7" />
            <path d="M4 4v6h6" />
        </>
    ),
    warning: (
        <>
            <path d="M10.3 4.1 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.1a2 2 0 0 0-3.4 0Z" />
            <path d="M12 9v4M12 17h.01" />
        </>
    ),
    lock: (
        <>
            <rect x="5" y="10" width="14" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </>
    ),
    chevronRight: <path d="m9 18 6-6-6-6" />,
    mapPin: (
        <>
            <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
            <circle cx="12" cy="10" r="2.5" />
        </>
    ),
    thermometer: (
        <>
            <path d="M10 14.8V5a2 2 0 1 1 4 0v9.8a4 4 0 1 1-4 0Z" />
            <path d="M12 8v8" />
        </>
    ),
    cloudSun: (
        <>
            <path d="M8.5 15.5H6.8a3.8 3.8 0 1 1 .6-7.55A5.5 5.5 0 0 1 18 9.6a3 3 0 1 1 .2 5.9H8.5Z" />
            <path d="M15 3v2M19.2 4.8l-1.4 1.4M10.8 4.8l1.4 1.4" />
        </>
    ),
    flower: (
        <>
            <circle cx="12" cy="12" r="2.2" />
            <path d="M12 9c-2.8-1.2-3.7-4.1-1.4-5.5C12.4 2.4 14 4.2 13.2 7" />
            <path d="M15 10c1.2-2.8 4.1-3.7 5.5-1.4 1.1 1.8-.7 3.4-3.5 2.6" />
            <path d="M14 15c2.8 1.2 3.7 4.1 1.4 5.5-1.8 1.1-3.4-.7-2.6-3.5" />
            <path d="M9 14c-1.2 2.8-4.1 3.7-5.5 1.4C2.4 13.6 4.2 12 7 12.8" />
        </>
    ),
    fruit: (
        <>
            <path d="M12 8c-3.9-3.2-8-.9-8 3.2C4 16.4 7.3 20 12 20s8-3.6 8-8.8C20 7.1 15.9 4.8 12 8Z" />
            <path d="M12 8c0-3 1.6-5 4.5-5" />
            <path d="M12 6c-2.1 0-3.6-.9-4.5-2.7C9.6 2.9 11.1 3.8 12 6Z" />
        </>
    ),
    harvest: (
        <>
            <path d="M5 10h14l-1 10H6L5 10Z" />
            <path d="M8 10c0-3 1.4-5 4-6 2.6 1 4 3 4 6" />
            <path d="M9 14v2M12 14v2M15 14v2" />
        </>
    ),
    wifiOff: (
        <>
            <path d="M2 8.5A15.5 15.5 0 0 1 7.2 5.7" />
            <path d="M16.8 5.7A15.5 15.5 0 0 1 22 8.5" />
            <path d="M5 12a10.8 10.8 0 0 1 5.1-2.6" />
            <path d="M14.7 9.8A10.5 10.5 0 0 1 19 12" />
            <path d="M8.7 15.5A5.5 5.5 0 0 1 12 14.4c1.3 0 2.5.4 3.3 1.1" />
            <path d="M12 19h.01" />
            <path d="M3 3l18 18" />
        </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    circle: <circle cx="12" cy="12" r="8" />,
    shield: (
        <>
            <path d="M12 3 19 6v5c0 4.8-2.8 8.2-7 10-4.2-1.8-7-5.2-7-10V6l7-3Z" />
            <path d="m9 12 2 2 4-5" />
        </>
    ),
    document: (
        <>
            <path d="M6 3h8l4 4v14H6Z" />
            <path d="M14 3v5h5M9 12h6M9 16h6" />
        </>
    ),
    download: (
        <>
            <path d="M12 4v11" />
            <path d="m8 11 4 4 4-4" />
            <path d="M5 20h14" />
        </>
    ),
    device: (
        <>
            <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
            <path d="M10 18.5h4" />
        </>
    ),
    arrowRight: <path d="M5 12h14M14 7l5 5-5 5" />,
    heart: (
        <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9Z" />
    ),
    message: (
        <path d="M5 17.5 3.5 21 8 18h9a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3Z" />
    ),
    flag: (
        <>
            <path d="M5 21V4" />
            <path d="M5 4h11l-2 4 2 4H5" />
        </>
    ),
    users: (
        <>
            <circle cx="9" cy="8" r="3" />
            <path d="M3.5 19v-1.2A4.5 4.5 0 0 1 8 13.5h2A4.5 4.5 0 0 1 14.5 18V19" />
            <circle cx="17" cy="9" r="2.2" />
            <path d="M16.2 13.8A3.6 3.6 0 0 1 20.5 17.2V19" />
        </>
    ),
};

function Icon({
    name,
    size = 20,
    strokeWidth = 1.8,
    className = "",
    filled = false
}) {
    const icon = ICONS[name];

    if (!icon) {
        return null;
    }

    return (
        <svg
            className={`ui-icon ${className}`.trim()}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={filled ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
        >
            {icon}
        </svg>
    );
}

export default Icon;
