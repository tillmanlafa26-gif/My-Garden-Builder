import {
    Link
} from "react-router";

import BottomNav from "../components/BottomNav";
import Icon from "../components/Icon";

function Terms() {
    return (
        <div className="app-container legal-page">
            <header className="app-header legal-page-header">
                <span className="legal-page-icon">
                    <Icon
                        name="document"
                        size={26}
                    />
                </span>

                <h1>Terms of Use</h1>

                <p>
                    Rules for accounts, community posts, and garden planning with My Garden Builder.
                </p>
            </header>

            <section className="legal-card">
                <h2>Planning estimates</h2>
                <p>
                    Garden layouts, spacing, materials, planting dates, watering schedules, frost dates, maturity dates, and harvest windows are planning estimates. Real results can vary with cultivar, microclimate, soil, pests, weather, construction methods, and plant health.
                </p>
            </section>

            <section className="legal-card">
                <h2>Building responsibility</h2>
                <p>
                    Before digging, building beds, installing irrigation, attaching structures, or changing a property, confirm utility locations, property rules, local requirements, manufacturer instructions, and any landlord or homeowners-association restrictions that apply to you.
                </p>
            </section>

            <section className="legal-card">
                <h2>Third-party information</h2>
                <p>
                    Some plant, weather, and climate information comes from third-party services. Availability and accuracy can change, and My Garden Builder cannot guarantee uninterrupted access to those services.
                </p>
            </section>

            <section className="legal-card">
                <h2>Who can join</h2>
                <p>
                    My Garden Builder accounts are for adults. You must be 18 or older to create an account. The app asks for your date of birth at sign-up, and the database rejects an account that does not meet that age.
                </p>
            </section>

            <section className="legal-card">
                <h2>Local storage and cloud sync</h2>
                <p>
                    The app keeps a copy of your garden in this browser so it can keep working offline. When cloud sync is configured, signing in also saves that garden to your account so you can open it on another device. You are responsible for keeping any separate records you cannot afford to lose.
                </p>
            </section>

            <section className="legal-card">
                <h2>Community rules</h2>
                <p>
                    Posts you share on the feed are visible to other signed-in adults. Your private garden plan, plants, tasks, journal, and garden-space photos are not posted unless you choose to share a photo in a post.
                </p>
                <p>
                    Do not post illegal content, sexual content, hate, harassment, threats, spam, scams, or someone else's private information. Do not impersonate another person. Garden photos should be yours to share.
                </p>
                <p>
                    You can report a post, comment, photo, or member, and you can block a member. Reports are saved for the publisher to review. Content that breaks these rules may be removed, and accounts may be suspended.
                </p>
            </section>

            <section className="legal-card">
                <h2>Agreement</h2>
                <p>
                    Creating an account requires agreeing to these Terms and the Privacy Policy. If the rules change, signed-in members may be asked to agree again before using community features.
                </p>
            </section>

            <section className="legal-card">
                <h2>Account deletion</h2>
                <p>
                    You may delete your account at any time from Settings or from the account deletion page. Deletion removes the account and the data stored with it.
                </p>
            </section>

            <section className="legal-card">
                <h2>Use of recommendations</h2>
                <p>
                    Use the app as a planning and garden-management aid rather than as a guarantee of crop success, structural suitability, or a substitute for local professional guidance when a project requires it.
                </p>
            </section>

            <div className="legal-page-actions">
                <Link
                    to="/privacy"
                    className="legal-link-button"
                >
                    Read Privacy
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

export default Terms;
