import Link from "next/link";
import LoginForm from "./LoginForm";
import "./login.css";
import "./login-monochrome.css";

export const dynamic = "force-dynamic";
export default function LoginPage() {
    return <div className="office-login"><div className="office-login-art"><Link href="/" className="office-login-brand">VOYAGE<span>®</span></Link><div><p className="office-kicker">THE WORKSPACE / 001</p><h1>Make room<br />for what’s <em>next.</em></h1><p>One place to shape the stories, moments and collections that move Voyage forward.</p></div><span className="office-login-foot">FOR THE FEW. BUILT TO MOVE.</span></div><div className="office-login-panel"><div className="office-login-card"><p className="office-kicker">VOYAGE / OFFICE</p><h2>Welcome back.</h2><p className="office-muted">Sign in with your existing workspace account.</p>{process.env.BACKEND_URL ? <LoginForm /> : <p role="alert" className="office-error">Login unavailable. Configure BACKEND_URL and start the workspace API.</p>}<Link className="office-return" href="/">← Back to Voyage</Link></div></div></div>;
}
