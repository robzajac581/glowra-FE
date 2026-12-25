import React, { useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Next, Prev } from "../../../components/Slidericons";
import { photoCredit } from "../../../utils/photoCredit";

/**
 * Convert clinic name to title case (first letter of each word capitalized)
 */
const toTitleCase = (str) => {
	if (!str) return '';
	return str
		.toLowerCase()
		.split(' ')
		.map(word => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
};

/**
 * One gallery photo. The photo API can refuse a photo (daily limit reached,
 * outdated browser), so a failed load shows a placeholder, not a broken image.
 * A photo from the clinic's own website links back to it (GLO-158). The link is
 * nofollow: it is a source credit added automatically, not an endorsement.
 */
const GalleryPhoto = ({ photo, alt, eager, onCreditFocus }) => {
	const [failed, setFailed] = useState(false);
	const credit = photoCredit(photo);

	if (failed) {
		return (
			<div
				role="img"
				aria-label={`${alt} (photo unavailable)`}
				className="w-full h-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center rounded-[10px]"
			>
				<svg
					className="w-16 h-16 text-gray-400"
					fill="none"
					stroke="currentColor"
					viewBox="0 0 24 24"
					aria-hidden="true"
				>
					<path
						strokeLinecap="round"
						strokeLinejoin="round"
						strokeWidth={1.5}
						d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
					/>
				</svg>
			</div>
		);
	}

	return (
		<>
			<img
				src={photo.urls?.medium || photo.url}
				className="w-full h-full object-cover rounded-[10px]"
				alt={alt}
				width={photo.width}
				height={photo.height}
				loading={eager ? "eager" : "lazy"}
				referrerPolicy="no-referrer"
				onError={() => setFailed(true)}
			/>
			{credit && (
				<a
					href={credit.href}
					target="_blank"
					rel="noopener noreferrer nofollow"
					onFocus={onCreditFocus}
					className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded px-2 py-1 text-xs text-white bg-black/60 hover:bg-black/80 hover:underline"
				>
					{credit.text}
				</a>
			)}
		</>
	);
};

/**
 * Gallery Component
 * Displays clinic photos from Photos API
 * Returns null if no photos are available
 */
const Gallery = ({ photos, clinicName }) => {
	const [swiper, setSwiper] = useState(null);
	const [active, setActive] = useState(0);
	const slidePrev = () => swiper.slidePrev();
	const slideNext = () => swiper.slideNext();

	// Tabbing to a credit slides its photo into view. A click or tap also
	// focuses the link, but must not move it from under the pointer.
	const showFocusedSlide = (event, index) => {
		if (event.currentTarget.matches(":focus-visible")) swiper?.slideTo(index);
	};
	// The browser scrolls the wrapper to reach an off-screen focused link, after
	// the focus event. Only Swiper may move the slides, so put it back.
	const undoNativeScroll = (event) => {
		event.currentTarget.scrollLeft = 0;
	};

	// Normalize clinic name to title case
	const displayName = toTitleCase(clinicName);

	// Only show gallery if there are actual photos
	if (!photos || photos.length === 0) {
		return null;
	}

	const displayPhotos = photos;

	return (
		<div>
			<div className="slider--wrapper" onScroll={undoNativeScroll}>
				<div className="px-3 md:px-0 relative">
					<Swiper
						onSwiper={setSwiper}
						onSlideChange={(swiper) => setActive(swiper.activeIndex)}
						onEnded={(swiper) => setActive(displayPhotos.length - 1)}
						breakpoints={{
							0: {
								slidesPerView: 1.4,
								spaceBetween: 12,
							},
							500: {
								slidesPerView: 1.4,
								spaceBetween: 12,
							},
							768: {
								slidesPerView: 3,
								spaceBetween: 12,
							},
						}}
					>
						{displayPhotos.map((photo, index) => (
							<SwiperSlide key={photo.photoId || index}>
								<div className="relative rounded-[10px] overflow-hidden aspect-[4/3]">
									<GalleryPhoto
										photo={photo}
										alt={`${displayName || 'Clinic'} gallery ${index + 1}`}
										eager={index < 2}
										onCreditFocus={(event) => showFocusedSlide(event, index)}
									/>
								</div>
							</SwiperSlide>
						))}
					</Swiper>
					{active !== 0 && (
						<button
							type="button"
							className="slide-btn left-4"
							onClick={slidePrev}
							aria-label="Previous image"
						>
							<Prev />
						</button>
					)}
					{active !== displayPhotos.length - 1 && (
						<button
							type="button"
							className="slide-btn right-4"
							onClick={slideNext}
							aria-label="Next image"
						>
							<Next />
						</button>
					)}
				</div>
			</div>
		</div>
	);
};

export default React.memo(Gallery);
