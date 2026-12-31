export const FRESHBITE_SAMPLE_PROJECT = {
  title: 'FreshBite — Restaurant Meal Ordering Platform',
  clientName: 'FreshBite Kitchen Co.',
  estimatedBudget: '$6,500',
  targetTimeline: '6 weeks',
  clientMessages: `Hi team,

We are launching FreshBite, a weekly meal-prep and restaurant ordering web app for customers in Austin.
Our goal is to replace our manual WhatsApp and Google Form ordering flow so customers can browse weekly rotating menus, pick a 5-meal or 10-meal plan, and place orders online before Friday 8 PM cutoffs.

Key things we know we need:
- Customer login via email and magic link or password.
- Weekly menu catalog with dietary tags (Keto, Vegan, High-Protein) and calorie counts.
- Kitchen prep summary where our chef can export total meal counts every Saturday morning as a CSV.

A few areas still open on our end:
- Payments: we want online checkout with Stripe, though some regulars asked about Cash on Delivery too — not sure if we need both at launch.
- Order Notifications: customers should get updates when orders are confirmed or out for delivery, maybe via email, SMS, or WhatsApp.

We need the MVP live in 6 weeks ahead of our local gym partnership launch.`,
  developerNotes:
    'Audit hosting/domain responsibility, menu content and food image asset delivery, admin dashboard/order management scope, online payment vs COD, and notification channels.',
  assumptions: [
    'Client will provide restaurant menu items, descriptions, prices, and food photographs before UI buildout.',
    'Client owns hosting and domain setup under their cloud account.',
    'Order notifications will use email only for MVP; SMS/WhatsApp require third-party billing.',
  ],
}
