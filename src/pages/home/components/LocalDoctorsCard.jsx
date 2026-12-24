import React from "react";
import { Link } from "react-router-dom";
import { icons } from "../../../components/Icons";
import ClinicInitialAvatar from "../../../components/ClinicInitialAvatar";
import { clinicPath } from "../../../seo/clinicSlug";
import { GOOGLE_RATING_LABEL, visibleGoogleRating } from "../../../seo/googleRating";

/**
 * LocalDoctorsCard Component
 * Displays a clinic card with rating, review, and consultation CTA
 * Used in the "Book with Local Doctors" section on the homepage
 */
const LocalDoctorsCard = ({ clinic }) => {
	// State to track if photo failed to load (must be before early return)
	const [photoError, setPhotoError] = React.useState(false);

	if (!clinic) return null;

	const {
		clinicId,
		clinicName,
		city,
		state,
		rating,
		reviewCount,
		photoURL,
		featuredReview,
		review // Fallback in case the API uses 'review' instead of 'featuredReview'
	} = clinic;

	// Use either featuredReview or review field
	const displayReview = featuredReview || review;

	// Construct clinic URL
	const clinicUrl = clinicPath(clinicId, clinicName);

	// Format location display
	const locationDisplay = [city, state].filter(Boolean).join(", ");

	/**
	 * Normalize clinic name capitalization
	 * - Keep acronyms with periods (like R.A.M) all caps
	 * - Convert other all-caps words to title case (JOSEPH -> Joseph)
	 */
	const normalizeClinicName = (name) => {
		if (!name) return "";
		
		return name.split(' ').map(word => {
			// If word contains periods, it's likely an acronym - keep it as is
			if (word.includes('.')) {
				return word;
			}
			
			// If word is all caps and longer than 1 character, convert to title case
			if (word === word.toUpperCase() && word.length > 1) {
				return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
			}
			
			// Otherwise keep as is
			return word;
		}).join(' ');
	};

	const displayName = normalizeClinicName(clinicName);

	// Google rating, or null when hidden (under the review threshold) (GLO-147)
	const googleRating = visibleGoogleRating(rating, reviewCount);

	// Render star rating
	const renderStars = () => {
		const fullStars = Math.floor(googleRating);
		return [...Array(5)].map((_, i) => (
			<span key={i} className={`inline-flex ${i < fullStars ? '' : 'opacity-30'}`}>
				{icons.star}
			</span>
		));
	};

	// Truncate review text to fit card (approximately 250 chars for ~5 lines)
	const truncateText = (text, maxLength = 250) => {
		if (!text) return "";
		if (text.length <= maxLength) return text;
		// Find the last space before maxLength to avoid cutting words
		const truncated = text.substring(0, maxLength);
		const lastSpace = truncated.lastIndexOf(' ');
		return truncated.substring(0, lastSpace > 0 ? lastSpace : maxLength).trim() + " ...";
	};

	return (
		<div className="client-card flex flex-col h-full">
			<div className="flex items-center gap-4 mb-4">
				{photoURL && !photoError ? (
					<img
						src={photoURL}
						alt={displayName}
						className="w-[76px] h-[76px] rounded-full object-cover flex-shrink-0"
						onError={() => setPhotoError(true)}
					/>
				) : (
					<ClinicInitialAvatar clinicName={displayName} size={76} />
				)}
				<div className="flex-grow min-w-0">
					<h3 className="text-[26px] mb-[3px] leading-tight line-clamp-2 min-h-[60px]">
						{displayName}
					</h3>
					<p className="text-base text-dark text-opacity-70 mb-[3px]">
						Medical Aesthetics Clinic
					</p>
					{locationDisplay && (
						<p className="text-base text-dark text-opacity-40 font-light">
							{locationDisplay}
						</p>
					)}
				</div>
			</div>
			
			{googleRating !== null && (
				<div className="client-card-rating !mt-4">
					{googleRating.toFixed(1)}{" "}
					<div className="flex items-center gap-[2px]">
						{renderStars()}
					</div>{" "}
					{GOOGLE_RATING_LABEL} ({Number(reviewCount).toLocaleString()} reviews)
				</div>
			)}
			
			{/* Review text with fixed height for alignment */}
			<div className="flex-grow mb-4 min-h-[120px]">
				{displayReview && displayReview.text ? (
					<p className="client-quote line-clamp-5">
						{truncateText(displayReview.text, 250)}
					</p>
				) : (
					<p className="client-quote text-opacity-50">
						Highly rated clinic with exceptional service.
					</p>
				)}
			</div>
			
			{/* Push this section to bottom */}
			<div className="mt-auto">
				<div className="client-schedule mb-4">
					{icons.calendar}{" "}
					<span className="w-0 flex-grow self-center">
						Appointments Available
					</span>
				</div>
				
				<Link to={clinicUrl} className="btn w-full px-2">
					Request a Consultation
				</Link>
			</div>
		</div>
	);
};

export default LocalDoctorsCard;

