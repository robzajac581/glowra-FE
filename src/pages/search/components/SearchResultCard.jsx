import React, { useState } from "react";
import { Link } from "react-router-dom";
import { procedure } from "../../../components/Icons";
import ProcedureInfo from "../../../components/ProcedureInfo";
import { formatClinicLocationDisplay } from "../../../utils/addressUtils";
import { formatClinicPriceEstimate } from "../../../utils/clinicPriceDisplay";
import { formatProcedureDisplayName } from "../../../utils/procedureDisplayName";
import { clinicPath } from "../../../seo/clinicSlug";
import { GOOGLE_RATING_LABEL, visibleGoogleRating } from "../../../seo/googleRating";

/**
 * Clinic Card component for search results
 * Displays clinic information with relevant procedures
 */
const SearchResultCard = ({ clinic, searchQuery }) => {

	// Normalize clinic name to title case (capitalize first letter of each word)
	const formatClinicName = (name) => {
		if (!name) return '';
		return name
			.trim()
			.split(/\s+/)
			.map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
			.join(' ');
	};

	// Normalize category name to sentence case
	const formatCategoryName = (category) => {
		if (!category) return '';
		const trimmed = category.trim();
		return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
	};

	// Use displayProcedures (pre-computed in Search.jsx) or fallback to first 5 procedures
	const displayProcedures = clinic.displayProcedures || (clinic.procedures ? clinic.procedures.slice(0, 5) : []);
	const locationDisplay = formatClinicLocationDisplay({ city: clinic.city, state: clinic.state });

	// Base clinic URL
	const clinicUrl = clinicPath(clinic.clinicId, clinic.clinicName);
	
	// Google rating, or null when hidden (under the review threshold) (GLO-147)
	const googleRating = visibleGoogleRating(clinic.rating, clinic.reviewCount);
	
	// Check if we have gallery photos to use as fallback
	const hasGalleryPhotos = clinic.galleryPhotos && clinic.galleryPhotos.length > 0;
	
	// State to track image loading and fallback
	const [imageError, setImageError] = useState(false);
	const [imageLoaded, setImageLoaded] = useState(false);
	const [useGalleryFallback, setUseGalleryFallback] = useState(false);

	// Handle image error with gallery photo fallback
	const handleImageError = () => {
		if (!useGalleryFallback && hasGalleryPhotos) {
			// First error: Try first gallery photo
			setUseGalleryFallback(true);
			setImageLoaded(false);
		} else {
			// No gallery fallback available: Show placeholder
			setImageError(true);
		}
	};

	// Determine which photo URL to use
	const getPhotoUrl = () => {
		// If we're using gallery fallback, return first gallery photo
		if (useGalleryFallback && hasGalleryPhotos) {
			return clinic.galleryPhotos[0];
		}
		
		// Try primary photo first (backend proxy URL)
		if (clinic.photoURL) {
			return clinic.photoURL;
		}
		
		// If no primary photo, jump straight to gallery
		if (hasGalleryPhotos) {
			return clinic.galleryPhotos[0];
		}
		
		// No photos available at all
		return null;
	};

	// Check if we should attempt to show an image
	const shouldShowImage = !imageError && getPhotoUrl();

	return (
		<div className="procedure-card group h-full flex flex-col">
			{/* Clinic Image or No Photo Placeholder */}
			<div className="procedure-card-top flex-shrink-0 relative" style={{ minHeight: shouldShowImage ? 'auto' : '210px' }}>
				{shouldShowImage ? (
					<>
						<img 
							src={getPhotoUrl()} 
							alt={clinic.clinicName} 
							className="object-cover w-full h-full transition-opacity duration-300"
							style={{ opacity: imageLoaded ? 1 : 0 }}
							loading="lazy"
							referrerPolicy="no-referrer"
							onLoad={() => setImageLoaded(true)}
							onError={handleImageError}
						/>
						{/* Loading placeholder */}
						{!imageLoaded && (
							<div className="absolute inset-0 bg-gray-100 flex items-center justify-center">
								<div className="animate-pulse text-gray-400">Loading...</div>
							</div>
						)}
					</>
				) : (
					<div className="w-full h-[210px] bg-gradient-to-br from-gray-100 to-gray-200 flex flex-col items-center justify-center rounded-t-[10px]">
						<svg 
							className="w-16 h-16 text-gray-400 mb-2" 
							fill="none" 
							stroke="currentColor" 
							viewBox="0 0 24 24"
						>
							<path 
								strokeLinecap="round" 
								strokeLinejoin="round" 
								strokeWidth={1.5} 
								d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" 
							/>
						</svg>
						<span className="text-gray-500 text-sm font-medium">No Photo Available</span>
					</div>
				)}
				
				{/* Overlay Badges Container - Redesigned for better spacing */}
				<div className="absolute top-2 left-2 right-2 flex items-start justify-between gap-2">
					{/* Left: Clinic Category Badge */}
					{clinic.clinicCategory && (
						<div className="bg-primary text-white text-xs py-1.5 px-3 rounded-full font-medium shadow-md">
							{formatCategoryName(clinic.clinicCategory)}
						</div>
					)}
					
					{/* Right: Google rating, only when shown (GLO-147). No placeholder otherwise. */}
					{googleRating !== null && (
						<div className="flex flex-col items-end gap-1 ml-auto">
							<Link
								to={`${clinicUrl}#reviews`}
								onClick={(e) => e.stopPropagation()}
								aria-label={`${googleRating.toFixed(1)} ${GOOGLE_RATING_LABEL} (${Number(clinic.reviewCount).toLocaleString()} reviews)`}
								className="bg-white/95 backdrop-blur-sm text-gray-900 text-xs py-1.5 px-3 rounded-full font-bold shadow-md flex items-center gap-1 hover:bg-white transition-colors cursor-pointer"
							>
								<span>{googleRating.toFixed(1)}</span>
								{procedure.star}
								<span className="font-medium text-gray-700">{GOOGLE_RATING_LABEL}</span>
							</Link>
							<Link
								to={`${clinicUrl}#reviews`}
								onClick={(e) => e.stopPropagation()}
								className="bg-white/95 backdrop-blur-sm text-gray-700 text-xs py-1 px-3 rounded-full font-medium shadow-md flex items-center gap-1 hover:bg-white transition-colors cursor-pointer"
							>
								{procedure.reviews}
								<span>{Number(clinic.reviewCount).toLocaleString()} reviews</span>
							</Link>
						</div>
					)}
				</div>
			</div>

			{/* Clinic Info */}
			<div className="p-4 flex-1 flex flex-col">
				{/* Clinic Name - Fixed 2-line height for consistent alignment */}
				<div className="mb-3 h-[3.75rem] flex items-start">
					<Link 
						to={clinicUrl}
						className="hover:text-primary transition-colors"
					>
						<h5 className="name text-lg leading-snug line-clamp-2 font-bold">
							{formatClinicName(clinic.clinicName)}
						</h5>
					</Link>
				</div>
				
				{/* Location */}
				{(locationDisplay.city || locationDisplay.state) && (
					<div className="location text-xs flex items-center mb-3">
						<strong className="mr-1">{procedure.mapmarker2}</strong>
						<span>
							{locationDisplay.city}
							{locationDisplay.city && locationDisplay.state && `, `}
							{locationDisplay.state && (
								<strong className="text-primary font-black">
									{locationDisplay.state}
								</strong>
							)}
						</span>
					</div>
				)}

				{/* Procedures List */}
				<div className="flex-1">
					<div className="text-xs font-bold mb-1 text-gray-700">
						Featured Procedures:
					</div>
					<div className="space-y-1.5">
						{displayProcedures.length > 0 ? (
							displayProcedures.map((proc) => {
								// Handle both id and procedureId field names for compatibility
								const procId = proc.id || proc.procedureId;
								// Use name+category instead of ID for matching since IDs differ between endpoints
								const procName = proc.procedureName || proc.name;
								const displayName = formatProcedureDisplayName(procName);
								// GLO-131: the row link is a full-row overlay so the
								// procedure info button can sit beside the name without
								// nesting a button inside a link.
								return (
								<div
									key={procId}
									className="relative flex justify-between items-center text-xs hover:bg-gray-50 p-1.5 rounded transition-colors group/proc"
								>
									<Link
										to={`${clinicUrl}?openCategory=${encodeURIComponent(proc.category)}&procedureName=${encodeURIComponent(procName)}&autoAdd=true`}
										className="absolute inset-0 rounded"
										aria-label={`${displayName}, ${formatClinicPriceEstimate(proc.price)}`}
										onClick={(e) => e.stopPropagation()}
									/>
									<span className="flex items-center flex-1 min-w-0 pr-2">
										<span className="font-medium text-gray-800 group-hover/proc:text-primary truncate normal-case">
											{displayName}
										</span>
										<ProcedureInfo name={procName} className="relative z-[1] ml-0.5" />
									</span>
									<span className="text-primary font-bold whitespace-nowrap">
										{formatClinicPriceEstimate(proc.price)}
									</span>
								</div>
							);
							})
						) : (
							<div className="text-xs text-gray-500 italic py-2">
								View clinic for procedure details
							</div>
						)}
					</div>
					<div className="text-xs text-gray-500 mt-2">Prices are clinic-provided estimates.</div>
				</div>

				{/* View Clinic Button */}
				<div className="mt-auto">
					<Link 
						className="btn btn-sm w-full text-xs py-2 flex items-center justify-center gap-1" 
						to={clinicUrl}
					>
						View Clinic {procedure.arrowLink}
					</Link>
				</div>
			</div>
		</div>
	);
};

export default SearchResultCard;

