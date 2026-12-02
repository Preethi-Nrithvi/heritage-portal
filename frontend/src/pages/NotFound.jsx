import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <main className="container py-5">
      <div className="row justify-content-center">
        <div className="col-12 col-md-7 col-lg-6">
          <div className="heritage-card p-4 p-md-5 text-center">
            <h1 className="heritage-heading mb-3">Page Not Found</h1>
            <p className="mb-4">
              The page you are looking for does not exist or may have moved.
            </p>
            <Link to="/" className="btn heritage-btn-primary">
              Return Home
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
