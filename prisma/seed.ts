import { PrismaClient, UserRole, RideStatus } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

const BCRYPT_ROUNDS = 12;

async function hash(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

async function main() {
  console.log("Seeding database...");

  // Clean existing data
  await prisma.rating.deleteMany();
  await prisma.chatMessage.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.ride.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.venuePOI.deleteMany();
  await prisma.venue.deleteMany();
  await prisma.driverProfile.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await hash("password123");

  // --- Admin ---
  const admin = await prisma.user.create({
    data: {
      email: "admin@festcart.com",
      passwordHash,
      name: "FestCart Admin",
      role: UserRole.ADMIN,
      phone: "+1-555-000-0000",
      emailVerified: true,
    },
  });

  // --- Riders ---
  const riderData = [
    { email: "alex@example.com", name: "Alex Johnson", phone: "+1-555-100-0001" },
    { email: "maria@example.com", name: "Maria Garcia", phone: "+1-555-100-0002" },
    { email: "james@example.com", name: "James Wilson", phone: "+1-555-100-0003" },
    { email: "sarah@example.com", name: "Sarah Chen", phone: "+1-555-100-0004" },
    { email: "mike@example.com", name: "Mike Thompson", phone: "+1-555-100-0005" },
  ];

  const riders = [];
  for (const r of riderData) {
    const rider = await prisma.user.create({
      data: {
        email: r.email,
        passwordHash,
        name: r.name,
        role: UserRole.RIDER,
        phone: r.phone,
        emailVerified: true,
      },
    });
    riders.push(rider);
  }

  // --- Drivers ---
  const driverData = [
    { email: "driver1@example.com", name: "Carlos Rivera", phone: "+1-555-200-0001", cartModel: "Yamaha Drive2", cartCapacity: 4, licensePlate: "FC-001" },
    { email: "driver2@example.com", name: "Emily Park", phone: "+1-555-200-0002", cartModel: "Club Car Onward", cartCapacity: 6, licensePlate: "FC-002" },
    { email: "driver3@example.com", name: "David Kim", phone: "+1-555-200-0003", cartModel: "EZ-GO Express S4", cartCapacity: 4, licensePlate: "FC-003" },
    { email: "driver4@example.com", name: "Lisa Nguyen", phone: "+1-555-200-0004", cartModel: "Yamaha Drive2", cartCapacity: 4, licensePlate: "FC-004" },
    { email: "driver5@example.com", name: "Marcus Brown", phone: "+1-555-200-0005", cartModel: "Club Car Tempo", cartCapacity: 4, licensePlate: "FC-005" },
    { email: "driver6@example.com", name: "Rachel Davis", phone: "+1-555-200-0006", cartModel: "EZ-GO Freedom RXV", cartCapacity: 6, licensePlate: "FC-006" },
    { email: "driver7@example.com", name: "Tom Martinez", phone: "+1-555-200-0007", cartModel: "Yamaha Drive2", cartCapacity: 4, licensePlate: "FC-007" },
    { email: "driver8@example.com", name: "Priya Patel", phone: "+1-555-200-0008", cartModel: "Club Car Onward", cartCapacity: 6, licensePlate: "FC-008" },
  ];

  const drivers = [];
  for (const d of driverData) {
    const driver = await prisma.user.create({
      data: {
        email: d.email,
        passwordHash,
        name: d.name,
        role: UserRole.DRIVER,
        phone: d.phone,
        emailVerified: true,
        driverProfile: {
          create: {
            cartModel: d.cartModel,
            cartCapacity: d.cartCapacity,
            licensePlate: d.licensePlate,
            verified: true,
            isOnline: false,
            currentLat: 33.6803 + (Math.random() - 0.5) * 0.01,
            currentLng: -116.2389 + (Math.random() - 0.5) * 0.01,
            rating: 4.5 + Math.random() * 0.5,
            totalRides: Math.floor(Math.random() * 50) + 10,
            totalEarnings: Math.floor(Math.random() * 500) + 100,
          },
        },
      },
    });
    drivers.push(driver);
  }

  // --- Venue ---
  const venue = await prisma.venue.create({
    data: {
      name: "Desert Oasis Festival Grounds",
      centerLat: 33.6803,
      centerLng: -116.2389,
      radiusKm: 2.5,
      isActive: true,
    },
  });

  // --- 14 POIs ---
  const poisData = [
    { name: "Main Stage", lat: 33.6815, lng: -116.2375, type: "stage" },
    { name: "Sahara Tent", lat: 33.6825, lng: -116.2400, type: "stage" },
    { name: "Gobi Tent", lat: 33.6800, lng: -116.2410, type: "stage" },
    { name: "Mojave Tent", lat: 33.6790, lng: -116.2380, type: "stage" },
    { name: "Food Court North", lat: 33.6820, lng: -116.2365, type: "food" },
    { name: "Food Court South", lat: 33.6785, lng: -116.2395, type: "food" },
    { name: "Camping Zone A", lat: 33.6840, lng: -116.2350, type: "camping" },
    { name: "Camping Zone B", lat: 33.6845, lng: -116.2420, type: "camping" },
    { name: "Main Entrance", lat: 33.6770, lng: -116.2370, type: "entrance" },
    { name: "VIP Entrance", lat: 33.6775, lng: -116.2410, type: "entrance" },
    { name: "Medical Tent", lat: 33.6810, lng: -116.2390, type: "medical" },
    { name: "Restrooms East", lat: 33.6805, lng: -116.2360, type: "restroom" },
    { name: "Restrooms West", lat: 33.6805, lng: -116.2415, type: "restroom" },
    { name: "VIP Lounge", lat: 33.6815, lng: -116.2405, type: "vip" },
  ];

  for (const poi of poisData) {
    await prisma.venuePOI.create({
      data: { ...poi, venueId: venue.id },
    });
  }

  // --- 15 Historical Rides ---
  const rideTemplates = [
    { pickupName: "Main Entrance", pickupLat: 33.6770, pickupLng: -116.2370, dropoffName: "Main Stage", dropoffLat: 33.6815, dropoffLng: -116.2375 },
    { pickupName: "Camping Zone A", pickupLat: 33.6840, pickupLng: -116.2350, dropoffName: "Sahara Tent", dropoffLat: 33.6825, dropoffLng: -116.2400 },
    { pickupName: "Food Court North", pickupLat: 33.6820, pickupLng: -116.2365, dropoffName: "Gobi Tent", dropoffLat: 33.6800, dropoffLng: -116.2410 },
    { pickupName: "VIP Lounge", pickupLat: 33.6815, pickupLng: -116.2405, dropoffName: "Mojave Tent", dropoffLat: 33.6790, dropoffLng: -116.2380 },
    { pickupName: "Medical Tent", pickupLat: 33.6810, pickupLng: -116.2390, dropoffName: "Main Entrance", dropoffLat: 33.6770, dropoffLng: -116.2370 },
  ];

  for (let i = 0; i < 15; i++) {
    const template = rideTemplates[i % rideTemplates.length];
    const rider = riders[i % riders.length];
    const driver = drivers[i % drivers.length];
    const fare = 5 + Math.random() * 10;
    const commission = fare * 0.2;
    const driverEarnings = fare * 0.8;
    const tip = Math.random() > 0.5 ? Math.round(Math.random() * 5 * 100) / 100 : 0;
    const hoursAgo = i * 3 + Math.floor(Math.random() * 3);

    await prisma.ride.create({
      data: {
        riderId: rider.id,
        driverId: driver.id,
        pickupLat: template.pickupLat,
        pickupLng: template.pickupLng,
        pickupName: template.pickupName,
        dropoffLat: template.dropoffLat,
        dropoffLng: template.dropoffLng,
        dropoffName: template.dropoffName,
        status: RideStatus.COMPLETED,
        fare: Math.round(fare * 100) / 100,
        surgeMultiplier: 1.0,
        distance: Math.round(Math.random() * 2 * 100) / 100,
        estimatedTime: Math.floor(Math.random() * 10) + 2,
        commission: Math.round(commission * 100) / 100,
        driverEarnings: Math.round(driverEarnings * 100) / 100,
        tipAmount: tip,
        createdAt: new Date(Date.now() - hoursAgo * 3600000),
        acceptedAt: new Date(Date.now() - hoursAgo * 3600000 + 30000),
        completedAt: new Date(Date.now() - hoursAgo * 3600000 + 600000),
        payment: {
          create: {
            amount: Math.round(fare * 100),
            status: "CAPTURED",
            commissionAmount: Math.round(commission * 100),
            driverPayoutAmount: Math.round(driverEarnings * 100),
            tipAmount: Math.round(tip * 100),
          },
        },
      },
    });
  }

  console.log("Seed complete!");
  console.log(`  - 1 admin: admin@festcart.com`);
  console.log(`  - 5 riders: alex@, maria@, james@, sarah@, mike@ (@example.com)`);
  console.log(`  - 8 drivers: driver1@ through driver8@ (@example.com)`);
  console.log(`  - 1 venue with 14 POIs`);
  console.log(`  - 15 historical rides`);
  console.log(`  - All passwords: password123`);
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
