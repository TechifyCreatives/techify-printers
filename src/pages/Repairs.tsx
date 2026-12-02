import { Navigate } from "react-router-dom";

// Techify Printers does not offer device repairs. This route redirects to the shop.
const Repairs = () => <Navigate to="/products" replace />;

export default Repairs;
