// Shared by the signup forms and the API so the 18+ rule stays in one place.

export function todayIsoDate(today = new Date()) {
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${today.getFullYear()}-${month}-${day}`;
}

export function isAtLeast18(isoDate, today = new Date()) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(
        String(isoDate || "").slice(0, 10)
    );

    if (!match) {
        return false;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const born = new Date(year, month - 1, day);

    if (
        born.getFullYear() !== year ||
        born.getMonth() !== month - 1 ||
        born.getDate() !== day
    ) {
        return false;
    }

    const adultOn = new Date(
        today.getFullYear() - 18,
        today.getMonth(),
        today.getDate()
    );

    born.setHours(0, 0, 0, 0);
    adultOn.setHours(0, 0, 0, 0);

    return born <= adultOn;
}

export function validateAdultDateOfBirth(isoDate, today = new Date()) {
    if (!isoDate) {
        return "Enter your date of birth.";
    }

    if (!isAtLeast18(isoDate, today)) {
        return "You must be 18 or older to create an account.";
    }

    return "";
}
