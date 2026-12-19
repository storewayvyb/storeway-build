/* eslint-disable @typescript-eslint/no-explicit-any */
const cta = (title: string, text: string) => ({ type: 'cta', title, text, button: { label: 'Start free', href: '{signup}' } });
const split = (title: string, text: string, bullets: string[], reverse = false) => ({ type: 'split', title, text, bullets, image: '', reverse, cta: { label: 'Get started', href: '{signup}' } });

export const DEFAULTS: Record<string, any> = {
  site: { sections: [
    { type: 'topbar', enabled: false, text: '', href: '' },
    { type: 'menu', items: [{ label: 'Home', href: '/' }, { label: 'Why Storeway', href: '/#why' }, { label: 'Get Started Fast', href: '/#start' }, { label: 'Pricing', href: '/#pricing' }, { label: 'Switch to Storeway', href: '/#switch' }] },
    { type: 'seo', title: 'Storeway | Sell online and get paid fast', description: 'Build your online store, accept local payments and deliver anywhere with Storeway.' },
  ] },
  home: { sections: [
    { type: 'hero', video: '/hero.mp4', poster: '', kicker: 'Your storefront, ready to launch', title: 'Be the next', words: ['sold-out sensation', 'fan favorite', 'household name'], text: 'Pick a theme, add your products, connect payments and start selling. Manage orders, customers and shipping from one dashboard.', button: { label: 'Get started', href: '{signup}' }, secondary: { label: 'See features', href: '/#why' }, chips: ['🇳🇬 Naira, cedi and shilling ready', '💳 Paystack and Flutterwave', '🚚 Cash on delivery', '💬 Sell on WhatsApp'] },
    { type: 'rail', title: 'Stores like yours, live on Storeway', items: [{ name: 'Ada Fashion', image: '' }, { name: 'Lagos Leather', image: '' }, { name: 'Glow Beauty', image: '' }, { name: 'Home Nest', image: '' }, { name: 'Tech Hub', image: '' }, { name: 'Fresh Basket', image: '' }] },
    { type: 'tiles', anchor: 'why', title: 'Everything in one place', items: [
      { title: 'A store built to sell', text: 'Launch with a ready theme, then shape every page in the builder.', image: '', cta: { label: 'Explore the builder', href: '/why-storeway' } },
      { title: 'Run it all from one dashboard', text: 'Payments, orders, delivery and customers, together.', image: '', cta: { label: 'See how', href: '/why-storeway' } },
      { title: 'Sell on every channel', text: 'Your website, social media and WhatsApp, with one product list.', image: '', cta: { label: 'Learn more', href: '/why-storeway' } } ] },
    split('Get paid the way your customers pay', 'Offer cards, bank transfer and cash on delivery in one smooth checkout.', ['Paystack and Flutterwave', 'Bank transfer', 'Cash on delivery']),
    split('Deliver without the stress', 'Connect local couriers, print labels and keep customers updated automatically.', ['Courier partners', 'Live order tracking', 'Email, SMS and WhatsApp updates'], true),
    { type: 'tiles', title: 'For every kind of seller', items: [
      { title: 'Start small', text: 'Launch from your phone with a handful of products.', image: '' },
      { title: 'Grow steadily', text: 'Add a custom domain, more stores and delivery partners.', image: '' },
      { title: 'Scale up', text: 'Team accounts, developer tools and priority support.', image: '' } ] },
    { type: 'stats', items: [{ value: '4', label: 'Payment providers' }, { value: '4', label: 'Delivery partners' }, { value: '4', label: 'Ways to message customers' }, { value: '24/7', label: 'Your store never closes' }] },
    { type: 'steps', anchor: 'start', title: 'Open your store in three steps', items: [{ title: 'Add your first product', text: 'Upload photos, set a price and you are done.' }, { title: 'Customize your store', text: 'Pick a theme and make it yours.' }, { title: 'Set up payments', text: 'Turn on the ways you want to get paid.' }] },
    { ...split('Switch to Storeway without losing a sale', 'Bring your products and customers with you. Our team helps with every step.', ['Import your products', 'Keep your domain', 'Move your customers']), anchor: 'switch' },
    cta('Take your shot', 'Start on the free plan and upgrade when you grow.'),
  ] },
  'why-storeway': { sections: [
    { type: 'hero', title: 'Why businesses choose', words: ['Storeway'], text: 'Local payments, local delivery and simple tools you can run from your phone.', button: { label: 'Create your store', href: '{signup}' } },
    { type: 'features', title: 'Built for how Africa sells', items: [
      { icon: '💳', title: 'Get paid your way', text: 'Cards, transfer and cash on delivery in one checkout.' }, { icon: '🎨', title: 'Store builder', text: 'Pages and themes that match your brand.' },
      { icon: '🌍', title: 'Your own domain', text: 'Start free, then connect your domain.' }, { icon: '🚚', title: 'Delivery built in', text: 'Couriers, labels and tracking.' },
      { icon: '💬', title: 'Talk to customers', text: 'Email, SMS and WhatsApp updates.' }, { icon: '📈', title: 'Wallet and reports', text: 'Clear sales and settlements.' } ] },
    split('Made for your customers', 'Fast on any phone and easy to pay on.', ['Mobile-first checkout', 'Light, dark and system themes', 'Order tracking']),
    cta('See it for yourself', 'Create your store in minutes.'),
  ] },
  pricing: { sections: [
    { type: 'hero', title: 'Simple pricing that', words: ['grows with you'], text: 'Start free. Upgrade when your business needs more.' },
    { type: 'plans', items: [
      { name: 'Starter', price: '₦0', period: '/ month', features: ['1 store', '50 products', 'Storeway subdomain'], cta: { label: 'Get started', href: '{signup}' } },
      { name: 'Growth', price: '₦15,000', period: '/ month', hot: true, features: ['3 stores', 'Unlimited products', 'Custom domain', 'Delivery partners'], cta: { label: 'Get started', href: '{signup}' } },
      { name: 'Scale', price: '₦45,000', period: '/ month', features: ['Unlimited stores', 'Team accounts', 'Developer API', 'Priority support'], cta: { label: 'Get started', href: '{signup}' } } ] },
    { type: 'faq', title: 'Questions', items: [{ q: 'Can I change plans later?', a: 'Yes, any time from your dashboard.' }, { q: 'Do you charge transaction fees?', a: 'Payment providers charge their own fees. We show them before you go live.' }, { q: 'Is there a free trial?', a: 'The Starter plan is free, so you can try Storeway first.' }] },
    cta('Pick a plan that fits', 'You can start free today.'),
  ] },
  switch: { sections: [
    { type: 'hero', title: 'Switch to', words: ['Storeway'], text: 'Move your store without losing customers or sales.', button: { label: 'Start your move', href: '{signup}' } },
    { type: 'steps', title: 'How it works', items: [{ title: 'Create your account', text: 'It takes a few minutes.' }, { title: 'Bring your products', text: 'Import a spreadsheet of products and prices.' }, { title: 'Pick a theme and connect payments', text: 'Match your brand and turn on payments.' }, { title: 'Point your domain', text: 'We guide you through the DNS change.' }] },
    split('What moves with you', 'Your catalog and customers come along.', ['Products and photos', 'Customers', 'Order history', 'Your domain']),
    cta('Ready to switch?', 'Our team can help you move.'),
  ] },
};
