#!/usr/bin/env python3
"""
Fix payroll employee schema migration issue
Add missing tax_enabled field to existing payroll employee records
"""

import asyncio
import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables
ROOT_DIR = Path(__file__).parent / 'backend'
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

async def fix_payroll_schema():
    """Fix payroll employee schema by adding missing tax_enabled field"""
    print("🔧 Starting payroll schema migration...")
    
    # Find all payroll employees without tax_enabled field
    payroll_employees = await db.payroll_employees.find({"tax_enabled": {"$exists": False}}).to_list(None)
    
    print(f"Found {len(payroll_employees)} payroll employees missing tax_enabled field")
    
    if len(payroll_employees) == 0:
        print("✅ No payroll employees need schema migration")
        return
    
    # Update each payroll employee to add tax_enabled field
    updated_count = 0
    for emp in payroll_employees:
        # Set tax_enabled based on is_minimum_wage (minimum wage employees typically have tax disabled)
        is_minimum_wage = emp.get('is_minimum_wage', False)
        tax_enabled = not is_minimum_wage  # Tax enabled by default, disabled for minimum wage
        
        result = await db.payroll_employees.update_one(
            {"_id": emp["_id"]},
            {"$set": {"tax_enabled": tax_enabled}}
        )
        
        if result.modified_count > 0:
            updated_count += 1
            print(f"✅ Updated {emp.get('full_name', 'Unknown')} - tax_enabled: {tax_enabled}")
    
    print(f"🎉 Schema migration complete! Updated {updated_count} payroll employee records")

async def verify_payroll_schema():
    """Verify all payroll employees have required fields"""
    print("\n🔍 Verifying payroll employee schema...")
    
    payroll_employees = await db.payroll_employees.find().to_list(None)
    print(f"Total payroll employees: {len(payroll_employees)}")
    
    required_fields = ['tax_enabled', 'is_minimum_wage', 'salary', 'status', 'allowances', 'deductions']
    
    for emp in payroll_employees:
        missing_fields = [field for field in required_fields if field not in emp]
        if missing_fields:
            print(f"❌ {emp.get('full_name', 'Unknown')} missing fields: {missing_fields}")
        else:
            print(f"✅ {emp.get('full_name', 'Unknown')} - all required fields present")

async def main():
    try:
        await fix_payroll_schema()
        await verify_payroll_schema()
    except Exception as e:
        print(f"❌ Error during schema migration: {str(e)}")
    finally:
        client.close()

if __name__ == "__main__":
    asyncio.run(main())