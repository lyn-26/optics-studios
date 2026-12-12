import "./globals.css";
import { StoreProvider } from "@/lib/store";
import Nav from "./components/Nav";
import Footer from "./components/Footer";

export const metadata = {
  title: "Optics Studios — Photography",
  description: "Find your style, build your package and book your photography session in one place.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <StoreProvider>
          <Nav />
          <main className="main">{children}</main>
          <Footer />
        </StoreProvider>
      </body>
    </html>
  );
}
