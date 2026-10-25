# Import all models here so SQLAlchemy's Base.metadata knows about every table
# when create_all() is called.

from models.users import User  # noqa: F401
from models.college import College  # noqa: F401
from models.category import Category  # noqa: F401
from models.listing import Listing  # noqa: F401
from models.listing_image import ListingImage  # noqa: F401
from models.user_browse_college import UserBrowseCollege  # noqa: F401
from models.report import Report  # noqa: F401
from models.cart import Cart  # noqa: F401
from models.cart_items import CartItem  # noqa: F401
from models.support_ticket import SupportTicket  # noqa: F401
from models.email_verification_otp import EmailVerificationOTP  # noqa: F401
from models.pending_email_verification import PendingEmailVerification  # noqa: F401
from models.pending_telegram_verification import PendingTelegramVerification  # noqa: F401
from models.password_reset_otp import PasswordResetOTP  # noqa: F401
from models.rate_limit_bucket import RateLimitBucket  # noqa: F401