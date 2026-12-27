import React from "react";
import { Link } from "react-router-dom";

const Footer = () => {
	return (
		<footer className="footer">
			<div className="container">
				<div className="footer-wrapper">
					<div className="footer-left">
						<Link to="/" className="footer-logo">
							<img src="/img/logo-bigger.svg" alt="" />
						</Link>
					</div>
					<div className="footer-center">
						<h5 className="footer-title">Pages</h5>
						<div className="footer-page-links">
							<ul className="flex flex-col gap-[11px]">
								{menu.map((item, index) => (
									<li key={index}>
										<Link to={item.url}>{item.name}</Link>
									</li>
								))}
							</ul>
							<ul className="flex flex-col gap-[11px]">
								{menu2.map((item, index) => {
									const handleListClinicClick = (e) => {
										if (item.url === '/list-your-clinic') {
											// Dispatch custom event to signal wizard reset
											// This ensures the wizard always starts fresh when link is clicked
											window.dispatchEvent(new CustomEvent('resetWizard'));
										}
									};
									
									return (
										<li key={index}>
											<Link 
												to={item.url}
												onClick={handleListClinicClick}
											>
												{item.name}
											</Link>
										</li>
									);
								})}
							</ul>
						</div>
					</div>
					<div className="footer-right">
						{/* TODO: add social media links back one day???? */}
						{/* <h5 className="footer-title">In Social Media</h5> */}
						{/* <ul className="social">
							{social.map((item, index) => (
								<li key={index}>
									<Link to={item.url}>{item.icon}</Link>
								</li>
							))}
						</ul> */}
						{/* TODO: add copyright text back one day???? */}
						{/* <div className="text-xs text-black">
							All Right reserved &copy; GlowUp
						</div> */}
					</div>
				</div>
				{/* Credit for the open map data some clinic listings start from.
				    Foursquare's notice asks for its attribution, license and
				    notice to be passed on, and for changes to be stated. */}
				<p className="footer-data-credit">
					Some clinic information is based on data from{" "}
					<a
						href="https://docs.overturemaps.org/attribution/"
						target="_blank"
						rel="noopener noreferrer"
					>
						Overture Maps Foundation
					</a>{" "}
					and{" "}
					<a
						href="https://opensource.foursquare.com/places-notice-txt/"
						target="_blank"
						rel="noopener noreferrer"
					>
						Foursquare
					</a>
					, modified by Glowra. Foursquare data © Foursquare Labs, Inc., licensed under{" "}
					<a
						href="https://www.apache.org/licenses/LICENSE-2.0"
						target="_blank"
						rel="noopener noreferrer"
					>
						Apache 2.0
					</a>
					.
				</p>
			</div>
		</footer>
	);
};

const menu = [
	{
		name: "Home",
		url: "/",
	},
	{
		name: "Search",
		url: "/search",
	},
	{
		name: "Blog",
		url: "/blog",
	},
];
const menu2 = [
	{
		name: "About Us",
		url: "/about-us",
	},
	{
		name: "List your clinic",
		url: "/list-your-clinic",
	},
];

// const social = [
// 	{
// 		icon: socialIcons.whatsapp,
// 		url: "",
// 	},
// 	{
// 		icon: socialIcons.mail,
// 		url: "",
// 	},
// 	{
// 		icon: socialIcons.instagram,
// 		url: "",
// 	},
// 	{
// 		icon: socialIcons.facebook,
// 		url: "",
// 	},
// 	{
// 		icon: socialIcons.pinterest,
// 		url: "",
// 	},
// ];

export default Footer;
