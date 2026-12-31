import {
    Link
} from "react-router";

import BottomNav from "../components/BottomNav";
import Icon from "../components/Icon";

function Privacy() {
    return (
        <div className="app-container legal-page">
            <header className="app-header legal-page-header">
                <span className="legal-page-icon">
                    <Icon
                        name="shield"
                        size={26}
                    />
                </span>

                <h1>Privacy</h1>

                <p>
                    How My Garden Builder handles garden and account data.
                </p>
            </header>

            <section className="legal-card">
                <h2>Local garden data</h2>
                <p>
                    My Garden Builder keeps a local browser copy of your garden profile, crops, tracked plants, watering records, calendar events, journal entries, supplies, theme preferences, and onboarding status so the app can remain responsive and continue working when cloud sync is unavailable.
                </p>
                <p>
                    Clearing browser storage or using Reset to Original State removes this device's local copy. If you are signed in, that reset does not delete your cloud garden.
                </p>
            </section>

            <section className="legal-card">
                <h2>Accounts are 18+</h2>
                <p>
                    Creating an account requires a date of birth, and only people 18 or older can join. That date is stored on your private profile so the app and the database can enforce the age rule. It is not shown on your public profile or in the feed.
                </p>
            </section>

            <section className="legal-card">
                <h2>Optional account and cloud sync</h2>
                <p>
                    When Supabase cloud sync is configured, you can create an account or sign in to synchronize garden records across devices. Account authentication and synchronized garden records are handled through Supabase.
                </p>
                <p>
                    Cloud sync is optional. If it is not configured, you are signed out, or a cloud request fails, My Garden Builder continues using the local browser copy.
                </p>
            </section>

            <section className="legal-card">
                <h2>Garden feed</h2>
                <p>
                    If you post to the feed, the text and any photo you attach are visible to other signed-in adults, along with your display name, avatar, bio, and growing zone if you add them. Follows, likes, and comments are also visible to signed-in adults. Private garden plans, tracked plants, tasks, supplies, watering records, calendar events, and journal entries stay in your account.
                </p>
                <p>
                    You can delete your own posts and comments, block another member, or send a report. A report is stored for the project owner. Blocking hides that member's posts for you.
                </p>
            </section>

            <section className="legal-card">
                <h2>Private suggestions</h2>
                <p>
                    When a signed-in member sends a suggestion, the app stores the message, category, account ID, and submission time. Only authorized project administrators can read suggestions. They never appear in the Garden Feed. The account ID helps enforce a daily submission limit and is cleared from suggestions if the account is deleted. Don’t include sensitive information in your feedback.
                </p>
            </section>

            <section className="legal-card">
                <h2>Garden photos</h2>
                <p>
                    Camera images can be used locally by the garden designer. Raw image data is excluded from the normal garden snapshot. When you are signed in, the garden-space photo can be uploaded to a private storage folder that only your account can read. Photos you attach to a feed post are stored separately so other signed-in members can see them.
                </p>
            </section>

            <section className="legal-card">
                <h2>Location</h2>
                <p>
                    Location access is optional. If you enable it, your browser provides coordinates that are used to request weather and historical climate information for your area. Your saved garden may keep those coordinates so the app can reuse your growing conditions.
                </p>
            </section>

            <section className="legal-card">
                <h2>Third-party garden data</h2>
                <p>
                    Weather and historical climate requests use Open-Meteo. Plant-library searches use Perenual. AI garden-assistant or garden-photo analysis requests may use the server-side AI integration enabled for this deployment. Those services receive only the information required to answer the request, and their own privacy practices apply.
                </p>
            </section>

            <section className="legal-card">
                <h2>Tracking and advertising</h2>
                <p>
                    The current app source does not include advertising, analytics tracking, or a system that sells personal garden data. If those capabilities are added later, this notice should be updated before release.
                </p>
            </section>

            <section className="legal-card">
                <h2>Camera, photos, and reminders</h2>
                <p>
                    The phone app can use the camera or photo library when you choose to take or attach a plant, garden, profile, or feed photo. Watering reminders are optional local notifications scheduled on the device. They are not advertising notifications.
                </p>
            </section>

            <section className="legal-card">
                <h2>Account deletion</h2>
                <p>
                    You can delete a signed-in account from Settings or from the account deletion page. Deletion removes the login and the garden, community, and photo data stored for that account. If you cannot sign in, use the deletion page instructions to request removal by email.
                </p>
            </section>

            <section className="legal-card">
                <h2>Your controls</h2>
                <p>
                    You can deny location access, use manual growing information, remain signed out and local-only, sign out of cloud sync, delete your account, and reset the local app data from Settings.
                </p>
            </section>

            <section className="legal-card">
                <h2>Contact</h2>
                <p>
                    Privacy questions and deletion requests can be sent to the support email listed on the store page and on the account deletion page.
                </p>
            </section>

            <div className="legal-page-actions">
                <Link
                    to="/terms"
                    className="legal-link-button"
                >
                    Read Terms
                </Link>

                <Link
                    to="/account/delete"
                    className="legal-link-button"
                >
                    Delete account
                </Link>

                <Link
                    to="/"
                    className="legal-link-button secondary"
                >
                    Return Home
                </Link>
            </div>

            <BottomNav />
        </div>
    );
}

export default Privacy;
