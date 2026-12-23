import React, { useState, useEffect, useMemo } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Layout from "../../components/Layout";
import About from "./components/About";
import ClinicBanner from "./components/ClinicBanner";
import ClinicProcedures from "./components/ClinicProcedures";
import ClinicRightSidebar from "./components/ClinicRightSidebar";
import Gallery from "./components/Gallery";
import Location from "./components/Location";
import ReviewsForCosmetics from "./components/ReviewsForCosmetics";
import WorkingHours from "./components/WorkingHours";
import { useClinicData } from "../../hooks/useClinicData";
import useScreen from "../../hooks/useScreen";
import API_BASE_URL from "../../config/api";
import { captureEvent } from "../../config/analytics";
import { SITE_URL } from "../../config/site";
import { clinicSeo, normalizeClinicFromApi, safeJson } from "../../seo/clinicSeo";
import { clinicPath, parseClinicId } from "../../seo/clinicSlug";
import { getStaticContent } from "../../prerender/staticContent";

const CLINIC_NOT_FOUND = "Clinic not found.";

// The prerendered clinic details, shown while the live data loads or if it
// can't be loaded, so the page is never empty or just an error (GLO-136).
const StaticClinic = ({ content, notice }) => (
	<Layout>
		<Helmet>
			<title>{content.title}</title>
			<meta name="description" content={content.description} />
		</Helmet>
		<section className="py-10">
			<div className="container">
				{notice && (
					<p className="mb-6 text-sm text-gray-600" role="status">
						{notice}
					</p>
				)}
				<div className="static-clinic" dangerouslySetInnerHTML={{ __html: content.html }} />
			</div>
		</section>
	</Layout>
);

const Clinic = () => {
	// The route param is "{slug}-{id}" or a bare id (GLO-101). Only the id is
	// used for lookups, so old or renamed slugs still load the clinic.
	const { id: clinicParam } = useParams();
	const parsedClinicId = parseClinicId(clinicParam);
	const clinicId = parsedClinicId === null ? null : String(parsedClinicId);
	const location = useLocation();
	const navigate = useNavigate();
	const [selectedData, setSelectedData] = useState([]);
	const [clinicInfo, setClinicInfo] = useState(null);
	const [providers, setProviders] = useState([]);
	const [requiresConsultRequest, setRequiresConsultRequest] = useState(false);
	const [consultMessage, setConsultMessage] = useState(null);
	const [procedures, setProcedures] = useState({});
	const [photos, setPhotos] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);

	// Same title, description and JSON-LD as the prerendered HTML (GLO-99).
	const seo = useMemo(
		() => (clinicInfo ? clinicSeo(normalizeClinicFromApi(clinicInfo, procedures), SITE_URL) : null),
		[clinicInfo, procedures]
	);

	// No robots meta here: noindex is decided on the server from the live
	// sitemap rule (middleware.js, GLO-135), never from what the browser
	// managed to fetch.

	// Client-side fallback for the 301 in middleware.js: a numeric, old or
	// wrong slug URL is replaced with the current slug URL, keeping ?query and
	// #hash. Same path as the canonical tag.
	useEffect(() => {
		if (!clinicInfo || !clinicInfo.clinicName) return;
		const canonicalPath = clinicPath(clinicInfo.clinicId || clinicId, clinicInfo.clinicName);
		if (!canonicalPath.startsWith("/clinic/") || location.pathname === canonicalPath) return;
		navigate(`${canonicalPath}${location.search}${location.hash}`, { replace: true });
	}, [clinicInfo, clinicId, location.pathname, location.search, location.hash, navigate]);

	const screenWidth = useScreen();
	const isMobileBreakpoint = screenWidth < 1024; // lg breakpoint in Tailwind is 1024px

	// Function to scroll to reviews section
	const scrollToReviewsSection = () => {
		const reviewsSection = document.getElementById('reviews');
		if (reviewsSection) {
			// Small delay to ensure the page has rendered
			setTimeout(() => {
				reviewsSection.scrollIntoView({ 
					behavior: 'smooth',
					block: 'start'
				});
			}, 100);
		}
	};

	// Handle hash navigation to reviews section
	useEffect(() => {
		if (location.hash === '#reviews' && !loading) {
			scrollToReviewsSection();
		}
	}, [location.hash, loading]);

	// Parse Google Places data efficiently with memoization
	const { 
		workingHours, 
		isOpenNow, 
		closingTime
	} = useClinicData(clinicInfo);

	// Fetch clinic data on component mount
	useEffect(() => {
		const fetchClinicData = async () => {
			setLoading(true);
			setError(null);

			try {
				// Fetch clinic info, providers, procedures, and photos in parallel
				const [clinicResponse, providersResponse, proceduresResponse, photosResponse] = await Promise.all([
					fetch(`${API_BASE_URL}/api/clinics/${clinicId}`),
					fetch(`${API_BASE_URL}/api/clinics/${clinicId}/providers`),
					fetch(`${API_BASE_URL}/api/clinics/${clinicId}/procedures`),
					fetch(`${API_BASE_URL}/api/clinics/${clinicId}/photos`)
				]);

				// A definite "no such clinic" (e.g. deleted since the last build) is
				// not an outage: don't keep showing its old prices (GLO-136).
				if (clinicResponse.status === 404) {
					setError(CLINIC_NOT_FOUND);
					return;
				}

				// Check for response errors
				if (!clinicResponse.ok || !providersResponse.ok || !proceduresResponse.ok) {
					throw new Error('Failed to fetch clinic data');
				}

				// Parse JSON responses
				const clinicData = await clinicResponse.json();
				const providersData = await providersResponse.json();
				const proceduresData = await proceduresResponse.json();
				
				// Parse photos response (don't fail if photos endpoint has issues)
				let photosData = { photos: [] };
				if (photosResponse.ok) {
					photosData = await photosResponse.json();
				}

				// Update state with fetched data
				setClinicInfo(clinicData);
				// Handle new provider API response structure
				setProviders(providersData.providers || []);
				setRequiresConsultRequest(providersData.requiresConsultRequest || false);
				setConsultMessage(providersData.message || null);
				setProcedures(proceduresData);
				setPhotos(photosData.photos || []);

				captureEvent('clinic_viewed', {
					clinic_id: clinicId,
					clinic_name: clinicData?.clinicName
				});
			} catch (err) {
				console.error('Error fetching clinic data:', err);
				setError('Failed to load clinic data. Please try again later.');
			} finally {
				setLoading(false);
			}
		};

		if (clinicId) {
			fetchClinicData();
		} else {
			setError(CLINIC_NOT_FOUND);
			setLoading(false);
		}
	}, [clinicId]);

	const staticContent =
		loading || (error && error !== CLINIC_NOT_FOUND) ? getStaticContent(location.pathname) : null;
	if (staticContent) {
		return (
			<StaticClinic
				content={staticContent}
				notice={error ? "Refresh the page to see photos and request a consultation." : null}
			/>
		);
	}

	if (loading) {
		return (
			<Layout>
				<section className="py-10">
					<div className="container text-center">
						<div className="flex items-center justify-center h-64">
							<div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
						</div>
					</div>
				</section>
			</Layout>
		);
	}

	if (error) {
		return (
			<Layout>
				<section className="py-10">
					<div className="container">
						<div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded relative" role="alert">
							<strong className="font-bold">Error: </strong>
							<span className="block sm:inline">{error}</span>
						</div>
					</div>
				</section>
			</Layout>
		);
	}

	return (
		<Layout>
			{seo && (
				<Helmet>
					<title>{seo.title}</title>
					<meta name="description" content={seo.description} />
					<link rel="canonical" href={seo.url} />
					<meta property="og:type" content="website" />
					<meta property="og:title" content={seo.title} />
					<meta property="og:description" content={seo.description} />
					<meta property="og:url" content={seo.url} />
					<meta property="og:site_name" content="Glowra" />
					<meta name="twitter:card" content="summary" />
					<script type="application/ld+json">{safeJson(seo.schema)}</script>
				</Helmet>
			)}
			<section 
				className="py-10"
				style={{
					paddingBottom: isMobileBreakpoint && selectedData.length > 0 
						? 'calc(2.5rem + 120px + env(safe-area-inset-bottom))' 
						: undefined
				}}
			>
				<div className="container">
					<div className="flex flex-wrap gap-10">
						<div className="w-full lg:w-1/2 flex-grow">
							<div className="flex flex-col gap-6">
							<ClinicBanner 
								clinicInfo={clinicInfo} 
								providers={providers}
								photos={photos}
								requiresConsultRequest={requiresConsultRequest}
								consultMessage={consultMessage}
								isOpenNow={isOpenNow}
								closingTime={closingTime}
							/>
							<Gallery 
								photos={photos}
								clinicName={clinicInfo?.clinicName}
							/>
								<ClinicProcedures
									procedures={procedures}
									selectedData={selectedData}
									setSelectedData={setSelectedData}
								/>
								{/* Removed temporarily: GLOW-22 */}
								{/* <SpecialOffers
									selectedData={selectedData}
									setSelectedData={setSelectedData}
								/> */}
								<About 
									description={clinicInfo?.description}
									clinicName={clinicInfo?.clinicName}
								/>
							<WorkingHours 
								workingHours={workingHours}
								isOpenNow={isOpenNow}
							/>
						<ReviewsForCosmetics 
							reviews={clinicInfo?.googleReviewsJSON}
							clinicName={clinicInfo?.clinicName}
							totalReviewCount={clinicInfo?.googleReviewCount}
							reviewsLink={clinicInfo?.reviewsLink}
						/>
							<Location clinicInfo={clinicInfo} />
								{/* <InstagramPosts /> */}
								{/* Visit Website Button */}
								{/* {clinicInfo?.website && (
									<div className="mt-6 p-6 bg-gray-50 rounded-lg text-center">
										<a 
											href={clinicInfo.website.startsWith('http') ? clinicInfo.website : `https://${clinicInfo.website}`} 
											target="_blank" 
											rel="noopener noreferrer"
											className="btn"
										>
											Visit Clinic Website {procedure.arrowLink}
										</a>
									</div>
								)} */}
							</div>
						</div>
						<div className="w-full lg:w-1/4 flex-grow xl:max-w-[400px]">
							<ClinicRightSidebar 
								selectedData={selectedData} 
								clinicInfo={clinicInfo}
								clinicId={clinicId}
								procedures={procedures}
							/>
						</div>
					</div>
				</div>
			</section>
		</Layout>
	);
};

export default Clinic;