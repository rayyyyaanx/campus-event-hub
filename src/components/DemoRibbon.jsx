import { Link } from 'react-router-dom';

export default function DemoRibbon() {
  return (
    <div className="demo-ribbon">
      <div className="container">
        <span>Demo environment. Every event, student and payment here is fictional.</span>
        <Link to="/login">Sign in with a demo role</Link>
      </div>
    </div>
  );
}
