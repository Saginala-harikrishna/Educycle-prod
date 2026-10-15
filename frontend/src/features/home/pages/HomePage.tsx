
import { Link } from 'react-router-dom'
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined'
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined'
import BiotechOutlinedIcon from '@mui/icons-material/BiotechOutlined'
import EditNoteOutlinedIcon from '@mui/icons-material/EditNoteOutlined'
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined'
import Navbar from '../../../components/layout/Navbar'
import './HomePage.css'

const categories = [
  { name: 'Textbooks', Icon: AutoStoriesOutlinedIcon },
  { name: 'Electronics', Icon: DevicesOutlinedIcon },
  { name: 'Lab equipment', Icon: BiotechOutlinedIcon },
  { name: 'Stationery', Icon: EditNoteOutlinedIcon },
  { name: 'Software tools', Icon: TerminalOutlinedIcon },
]

function CartIllustration() {
  return (
    <div className="home-cart-visual" aria-hidden="true">
      <div className="home-cart-circle">
        <svg
          className="home-cart-icon"
          viewBox="0 0 320 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M24 30H49L78 166H251L282 68H63"
            stroke="currentColor"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M85 111H268M96 139H259"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M100 177L92 195C89 202 94 210 102 210H250"
            stroke="currentColor"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <circle cx="119" cy="232" r="15" fill="currentColor" />
          <circle cx="238" cy="232" r="15" fill="currentColor" />
          <path
            d="M116 80L126 155M171 80V155M226 80L216 155"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.35"
          />
          <circle cx="266" cy="42" r="19" fill="#3E6AE1" />
          <path
            d="M257 42L263 48L275 35"
            stroke="white"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="home-cart-caption">A better way to reuse.</span>
      </div>
    </div>
  )
}

export default function HomePage() {
  return (
    <div className="home-page">
      <Navbar />

      <main>
        <section className="home-hero">
          <div className="home-hero-layout">
            <div className="home-hero-content">
              <p className="home-eyebrow">THE CAMPUS MARKETPLACE</p>

              <h1>
                Good things deserve
                <br />
                a second life.
              </h1>

              <p className="home-hero-description">
                Buy, sell and reuse academic essentials within your community.
                Give useful items another chapter.
              </p>

              <div className="home-actions">
                <Link
                  to="/marketplace"
                  className="home-button home-button-primary"
                >
                  Explore marketplace
                </Link>

                <Link
                  to="/login"
                  className="home-button home-button-secondary"
                >
                  List an item
                </Link>
              </div>
            </div>

            <CartIllustration />
          </div>
        </section>

        <section className="home-section">
          <div className="home-container">
            <div className="home-section-heading">
              <h2>Everything for your next semester.</h2>
              <p>Find useful academic essentials in one place.</p>
            </div>

            <div className="home-category-grid">
              {categories.map((category) => (
                <Link
                  key={category.name}
                  to="/marketplace"
                  className="home-category"
                >
                  <span className="home-category-icon" aria-hidden="true">
                    <category.Icon />
                  </span>
                  <span className="home-category-name">
                    {category.name}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="home-section">
          <div className="home-container">
            <div className="home-section-heading">
              <h2>Find your next great deal.</h2>
              <p>Explore items shared by your campus community.</p>
            </div>

            <div className="home-featured-placeholder">
              Featured listings will appear here once we connect the API.
              <p>
                <Link to="/marketplace">Browse all listings →</Link>
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
