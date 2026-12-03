import { renderStoreButtons } from './ui/storeButtons.js?v=6dcf87f8cf';
import { renderBenefits } from './ui/benefits.js?v=36e5042df7';
import { markActiveNav } from './ui/activeNav.js?v=43d5bde388';
import { initContactForm } from './ui/contactForm.js?v=04386da1ff';
import { initHeroParallax } from './ui/parallax.js?v=9ed1169856';
import { initScrollReveal } from './ui/reveal.js?v=b924ac559c';
import { initHeroTitleSplit } from './ui/heroText.js?v=59588489f1';
import { initClickTracking } from './services/analytics.js?v=32e3c14f79';
import { initInviteHandler } from './ui/inviteHandler.js?v=4e84bc21b2';

initInviteHandler();
initClickTracking();
initHeroTitleSplit();
initScrollReveal();
markActiveNav();
initHeroParallax();

const storeContainer = document.getElementById('storeButtons');
if (storeContainer) renderStoreButtons(storeContainer);

const benefitContainer = document.getElementById('benefitPills');
if (benefitContainer) renderBenefits(benefitContainer);

const contactForm = document.getElementById('contactForm');
if (contactForm) initContactForm(contactForm);
